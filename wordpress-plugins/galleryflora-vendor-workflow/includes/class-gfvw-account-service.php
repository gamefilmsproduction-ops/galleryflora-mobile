<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

/**
 * Authenticated WooCommerce customer data with a deliberately small, private contract.
 * The service derives identity from the current WordPress user and never accepts a
 * customer ID from the request.
 */
final class GFVW_Account_Service {
	const ALLOWED_ADDRESS_GROUPS = array( 'billing', 'shipping' );
	const ALLOWED_ADDRESS_FIELDS = array(
		'first_name',
		'last_name',
		'company',
		'address_1',
		'address_2',
		'city',
		'state',
		'postcode',
		'country',
		'phone',
	);

	public function is_buyer_user( $user_id ) {
		$user = get_userdata( absint( $user_id ) );
		if ( ! $user || ! $user->exists() ) {
			return false;
		}
		$roles = is_array( $user->roles ) ? $user->roles : array();
		if ( in_array( 'administrator', $roles, true ) || in_array( 'seller', $roles, true ) || in_array( 'vendor', $roles, true ) ) {
			return false;
		}
		return in_array( 'customer', $roles, true ) || in_array( 'subscriber', $roles, true );
	}

	public function list_orders( $user_id, $page, $per_page ) {
		if ( ! function_exists( 'wc_get_orders' ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Buyer orders are unavailable.', 503 );
		}
		$args = array(
			'customer_id' => absint( $user_id ),
			'limit' => max( 1, min( 50, absint( $per_page ) ) ),
			'paged' => max( 1, absint( $page ) ),
			'orderby' => 'date',
			'order' => 'DESC',
			'return' => 'objects',
			'paginate' => true,
		);
		try {
			$result = wc_get_orders( $args );
		} catch ( \Throwable $error ) {
			return GFVW_Response_Normalizer::error( 'gfvw_internal_error', 'Buyer orders could not be loaded.', 500 );
		}
		$orders = is_object( $result ) && isset( $result->orders ) && is_array( $result->orders ) ? $result->orders : ( is_array( $result ) ? $result : array() );
		$total = is_object( $result ) && isset( $result->total ) ? absint( $result->total ) : count( $orders );
		$total_pages = is_object( $result ) && isset( $result->max_num_pages ) ? absint( $result->max_num_pages ) : ( $total ? (int) ceil( $total / max( 1, absint( $per_page ) ) ) : 0 );
		$items = array();
		foreach ( $orders as $order ) {
			if ( is_object( $order ) && $this->belongs_to_buyer( $order, $user_id ) ) {
				$items[] = $this->normalize_order( $order, false );
			}
		}
		return array( 'items' => $items, 'total' => $total, 'total_pages' => $total_pages );
	}

	public function get_order( $user_id, $order_id ) {
		if ( ! function_exists( 'wc_get_order' ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Buyer orders are unavailable.', 503 );
		}
		$order_id = absint( $order_id );
		if ( $order_id < 1 ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_order_id', 'Order not found.', 404 );
		}
		try {
			$order = wc_get_order( $order_id );
		} catch ( \Throwable $error ) {
			$order = null;
		}
		if ( ! is_object( $order ) || ! $this->belongs_to_buyer( $order, $user_id ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_order_not_found', 'Order not found.', 404 );
		}
		return $this->normalize_order( $order, true );
	}

	public function get_addresses( $user_id ) {
		$customer = $this->customer( $user_id );
		if ( is_wp_error( $customer ) ) {
			return $customer;
		}
		return array( 'billing' => $this->address( $customer, 'billing' ), 'shipping' => $this->address( $customer, 'shipping' ) );
	}

	public function update_addresses( $user_id, $payload ) {
		$validation = self::validate_address_payload( $payload );
		if ( true !== $validation ) {
			return GFVW_Response_Normalizer::error( 'gfvw_unknown_address_field' === $validation ? 'gfvw_unknown_address_field' : 'gfvw_invalid_address', 'Address data is invalid.', 422 );
		}
		$customer = $this->customer( $user_id );
		if ( is_wp_error( $customer ) ) {
			return $customer;
		}
		foreach ( self::ALLOWED_ADDRESS_GROUPS as $group ) {
			if ( empty( $payload[ $group ] ) ) {
				continue;
			}
			foreach ( $payload[ $group ] as $field => $value ) {
				$value = 'email' === $field ? sanitize_email( $value ) : sanitize_text_field( (string) $value );
				if ( 'country' === $field ) {
					$value = strtoupper( substr( $value, 0, 2 ) );
				}
				$setter = 'set_' . $group . '_' . $field;
				if ( method_exists( $customer, $setter ) ) {
					$customer->{$setter}( $value );
				}
			}
		}
		try {
			$customer->save();
		} catch ( \Throwable $error ) {
			return GFVW_Response_Normalizer::error( 'gfvw_internal_error', 'Address could not be saved.', 500 );
		}
		return $this->get_addresses( $user_id );
	}

	public function get_profile( $user_id ) {
		$user = get_userdata( absint( $user_id ) );
		if ( ! $user || ! $user->exists() ) {
			return GFVW_Response_Normalizer::error( 'gfvw_auth_required', 'Authentication required.', 401 );
		}
		return $this->profile( $user );
	}

	public function update_profile( $user_id, $payload ) {
		$validation = self::validate_profile_payload( $payload );
		if ( true !== $validation ) {
			return GFVW_Response_Normalizer::error( 'gfvw_unknown_profile_field' === $validation ? 'gfvw_unknown_profile_field' : 'gfvw_invalid_profile', 'Profile data is invalid.', 422 );
		}
		$values = array();
		foreach ( $payload as $field => $value ) {
			$values[ $field ] = sanitize_text_field( (string) $value );
		}
		$values['ID'] = absint( $user_id );
		$updated = wp_update_user( $values );
		if ( is_wp_error( $updated ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_profile_update_failed', 'Profile could not be saved.', 422 );
		}
		$user = get_userdata( absint( $user_id ) );
		return $user ? $this->profile( $user ) : GFVW_Response_Normalizer::error( 'gfvw_profile_update_failed', 'Profile could not be saved.', 500 );
	}

	public function update_password( $user_id, $payload ) {
		$validation = self::validate_password_payload( $payload );
		if ( true !== $validation ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_password', 'Password data is invalid.', 422 );
		}
		$user = get_userdata( absint( $user_id ) );
		if ( ! $user || ! wp_check_password( (string) $payload['current_password'], $user->user_pass, $user->ID ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_password', 'Current password is incorrect.', 422 );
		}
		$new_password = (string) $payload['new_password'];
		$updated = wp_update_user( array( 'ID' => $user->ID, 'user_pass' => $new_password ) );
		if ( is_wp_error( $updated ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_password_update_failed', 'Password could not be changed.', 500 );
		}
		return array( 'success' => true );
	}

	public function normalize_address_payload( $payload ) {
		if ( ! is_array( $payload ) ) {
			return null;
		}
		return $payload;
	}

	public static function validate_address_payload( $payload ) {
		if ( ! is_array( $payload ) ) {
			return 'invalid';
		}
		foreach ( $payload as $group => $values ) {
			if ( ! in_array( $group, self::ALLOWED_ADDRESS_GROUPS, true ) || ! is_array( $values ) ) {
				return 'invalid';
			}
			foreach ( array_keys( $values ) as $field ) {
				if ( ! in_array( $field, self::ALLOWED_ADDRESS_FIELDS, true ) ) {
					return 'unknown_address_field';
				}
			}
		}
		return true;
	}

	public static function validate_profile_payload( $payload ) {
		if ( ! is_array( $payload ) ) {
			return 'invalid';
		}
		foreach ( array_keys( $payload ) as $field ) {
			if ( ! in_array( $field, array( 'first_name', 'last_name', 'display_name' ), true ) ) {
				return 'unknown_profile_field';
			}
		}
		return true;
	}

	public static function validate_password_payload( $payload ) {
		$required = array( 'current_password', 'new_password', 'confirm_password' );
		if ( ! is_array( $payload ) || count( $payload ) !== count( $required ) || array_diff( $required, array_keys( $payload ) ) || array_diff( array_keys( $payload ), $required ) || ! is_string( $payload['current_password'] ?? null ) || ! is_string( $payload['new_password'] ?? null ) || ! is_string( $payload['confirm_password'] ?? null ) ) {
			return 'invalid';
		}
		if ( strlen( (string) $payload['new_password'] ) < 8 || (string) $payload['new_password'] !== (string) $payload['confirm_password'] ) {
			return 'mismatch';
		}
		return true;
	}

	private function customer( $user_id ) {
		if ( ! class_exists( '\WC_Customer' ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Buyer account data is unavailable.', 503 );
		}
		try {
			$customer = new \WC_Customer( absint( $user_id ) );
		} catch ( \Throwable $error ) {
			return GFVW_Response_Normalizer::error( 'gfvw_internal_error', 'Buyer account data is unavailable.', 500 );
		}
		return $customer && method_exists( $customer, 'get_id' ) && absint( $customer->get_id() ) === absint( $user_id ) ? $customer : GFVW_Response_Normalizer::error( 'gfvw_auth_required', 'Authentication required.', 401 );
	}

	private function address( $customer, $group ) {
		$result = array();
		foreach ( self::ALLOWED_ADDRESS_FIELDS as $field ) {
			$getter = 'get_' . $group . '_' . $field;
			$result[ $field ] = method_exists( $customer, $getter ) ? sanitize_text_field( (string) $customer->{$getter}() ) : '';
		}
		return $result;
	}

	private function profile( $user ) {
		return array(
			'first_name' => sanitize_text_field( (string) $user->first_name ),
			'last_name' => sanitize_text_field( (string) $user->last_name ),
			'display_name' => sanitize_text_field( (string) $user->display_name ),
			'email' => sanitize_email( (string) $user->user_email ),
			'username' => sanitize_user( (string) $user->user_login ),
		);
	}

	public static function owns_order( $order, $user_id ) {
		return method_exists( $order, 'get_customer_id' ) && \absint( $order->get_customer_id() ) === \absint( $user_id );
	}

	private function belongs_to_buyer( $order, $user_id ) {
		return self::owns_order( $order, $user_id );
	}

	private function normalize_order( $order, $detail ) {
		$date = method_exists( $order, 'get_date_created' ) ? $order->get_date_created() : null;
		$items = array();
		if ( method_exists( $order, 'get_items' ) ) {
			foreach ( $order->get_items() as $item_id => $item ) {
				if ( ! is_object( $item ) || ! method_exists( $item, 'get_name' ) ) {
					continue;
				}
				$product_id = method_exists( $item, 'get_product_id' ) ? absint( $item->get_product_id() ) : 0;
				$product = $product_id && function_exists( 'wc_get_product' ) ? wc_get_product( $product_id ) : null;
				$image = $product && method_exists( $product, 'get_image_id' ) && function_exists( 'wp_get_attachment_image_url' ) ? wp_get_attachment_image_url( absint( $product->get_image_id() ), 'thumbnail' ) : '';
				$items[] = array(
					'id' => absint( $item_id ),
					'product_id' => $product_id,
					'name' => sanitize_text_field( (string) $item->get_name() ),
					'quantity' => method_exists( $item, 'get_quantity' ) ? max( 1, (int) $item->get_quantity() ) : 1,
					'total' => method_exists( $item, 'get_total' ) ? sanitize_text_field( (string) $item->get_total() ) : '',
					'image' => $image ? esc_url_raw( $image ) : null,
				);
			}
		}
		$result = array(
			'id' => absint( $order->get_id() ),
			'number' => method_exists( $order, 'get_order_number' ) ? sanitize_text_field( (string) $order->get_order_number() ) : '',
			'date' => $date && method_exists( $date, 'format' ) ? $date->format( 'c' ) : null,
			'status' => method_exists( $order, 'get_status' ) ? sanitize_key( (string) $order->get_status() ) : 'unknown',
			'status_label' => method_exists( $order, 'get_status' ) ? $this->status_label( $order->get_status() ) : 'Status unavailable',
			'total' => method_exists( $order, 'get_total' ) ? sanitize_text_field( (string) $order->get_total() ) : '',
			'currency' => method_exists( $order, 'get_currency' ) ? sanitize_text_field( (string) $order->get_currency() ) : '',
			'item_count' => count( $items ),
			'items' => $items,
		);
		if ( $detail ) {
			$result['shipping_method'] = method_exists( $order, 'get_shipping_method' ) ? sanitize_text_field( (string) $order->get_shipping_method() ) : '';
			$result['payment_method'] = method_exists( $order, 'get_payment_method_title' ) ? sanitize_text_field( (string) $order->get_payment_method_title() ) : '';
			$result['billing'] = $this->order_address( $order, 'billing' );
			$result['shipping'] = $this->order_address( $order, 'shipping' );
		}
		return $result;
	}

	private function order_address( $order, $group ) {
		$result = array();
		foreach ( self::ALLOWED_ADDRESS_FIELDS as $field ) {
			$getter = 'get_' . $group . '_' . $field;
			$result[ $field ] = method_exists( $order, $getter ) ? sanitize_text_field( (string) $order->{$getter}() ) : '';
		}
		return $result;
	}

	private function status_label( $status ) {
		$statuses = function_exists( 'wc_get_order_statuses' ) ? wc_get_order_statuses() : array();
		$key = 'wc-' . sanitize_key( $status );
		return isset( $statuses[ $key ] ) ? wp_strip_all_tags( (string) $statuses[ $key ] ) : 'Status unavailable';
	}
}
