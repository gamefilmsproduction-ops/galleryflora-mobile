<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

final class GFVW_Order_Service {
	const FULFILLMENT_META = '_gfvw_fulfillment_state';
	const AUDIT_META = '_gfvw_fulfillment_audit';
	const MAX_AUDIT_ENTRIES = 50;

	public function dependencies_available() {
		return function_exists( 'wc_get_order' )
			&& $this->find_function( array( 'dokan_get_seller_id_by_order', 'dokan_get_vendor_id_by_order', 'dokan_get_seller_id_by_suborder', 'dokan_get_vendor_id_by_suborder' ) )
			&& $this->find_function( array( 'dokan_is_user_seller', 'dokan_is_seller' ) )
			&& $this->find_function( array( 'dokan_is_sub_order', 'dokan_is_suborder', 'dokan_is_order_suborder' ) )
			&& $this->find_function( array( 'dokan_is_seller_has_order', 'dokan_seller_has_order', 'dokan_is_seller_order' ) )
			&& ( $this->modern_order_service() || $this->find_function( array( 'dokan_get_seller_orders' ) ) );
	}

	public function is_vendor_user( $user_id ) {
		$function = $this->find_function( array( 'dokan_is_user_seller', 'dokan_is_seller' ) );
		if ( ! $function ) {
			return false;
		}
		try {
			return (bool) call_user_func( $function, absint( $user_id ) );
		} catch ( \Throwable $error ) {
			return false;
		}
	}

	/**
	 * @return \WP_Error|array{orders:array,total:int,total_pages:int}
	 */
	public function list_orders( $vendor_id, $page, $per_page ) {
		$args = array(
			'paged' => max( 1, (int) $page ),
			'posts_per_page' => max( 1, (int) $per_page ),
			'seller_id' => absint( $vendor_id ),
		);
		$order_service = $this->modern_order_service();
		$helper = null;
		if ( ! $order_service ) {
			$helper = $this->find_function( array( 'dokan_get_seller_orders' ) );
		}
		if ( ! $order_service && ! $helper ) {
			return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Vendor order service is unavailable.', 503 );
		}

		try {
			if ( $order_service ) {
				$result = call_user_func( array( $order_service, 'all' ), $args );
			} else {
				// Compatibility fallback for older Dokan installations only.
				$result = call_user_func( $helper, absint( $vendor_id ), $args );
			}
		} catch ( \Throwable $error ) {
			return GFVW_Response_Normalizer::error( 'gfvw_internal_error', 'Vendor orders could not be loaded.', 500 );
		}

		$items = array();
		$total = 0;
		$total_pages = 0;
		if ( $result instanceof \WP_Query ) {
			$total = (int) $result->found_posts;
			$total_pages = (int) $result->max_num_pages;
			$values = $result->posts;
		} else {
			$values = $this->listing_values( $result );
			if ( is_wp_error( $values ) ) {
				return $values;
			}
		}

		foreach ( $values as $value ) {
			$order_id = $this->listing_order_id( $value );
			if ( ! $order_id ) {
				return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Vendor order service returned an unsupported result.', 503 );
			}
			$order = $this->owned_order( $order_id, $vendor_id );
			if ( is_wp_error( $order ) ) {
				continue;
			}
			$items[] = GFVW_Response_Normalizer::normalize_order( $order, $this->read_state( $order ) );
		}

		if ( ! $total ) {
			$total = count( $items );
		}
		if ( ! $total_pages ) {
			$total_pages = $total ? (int) ceil( $total / max( 1, (int) $per_page ) ) : 0;
		}
		return array( 'orders' => $items, 'total' => $total, 'total_pages' => $total_pages );
	}

	/**
	 * Resolve a canonical vendor-owned order for internal chat authorization.
	 *
	 * This deliberately reuses the same Dokan and single-vendor classification
	 * used by the fulfillment workflow instead of creating a second ownership
	 * implementation. The order object never leaves the internal service layer.
	 *
	 * @return \WP_Error|array{order:object,vendor_id:int,classification:string}
	 */
	public function resolve_chat_order( $order_id ) {
		$order_id = absint( $order_id );
		if ( $order_id < 1 || ! function_exists( 'wc_get_order' ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		try {
			$order = wc_get_order( $order_id );
		} catch ( \Throwable $error ) {
			$order = null;
		}
		if ( ! $order || ! is_object( $order ) || ! class_exists( '\\WC_Order' ) || ! ( $order instanceof \WC_Order ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		if ( method_exists( $order, 'get_status' ) && 'trash' === sanitize_key( (string) $order->get_status() ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		$vendor_id = $this->resolve_vendor_id( $order );
		$classification = $vendor_id > 0 ? $this->classify_order_access( $order, $vendor_id ) : null;
		if ( $vendor_id < 1 || ! $classification ) {
			return GFVW_Response_Normalizer::error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		return array( 'order' => $order, 'vendor_id' => $vendor_id, 'classification' => $classification );
	}

	/**
	 * @return \WP_Error|object
	 */
	public function owned_order( $order_id, $vendor_id ) {
		$order_id = absint( $order_id );
		if ( $order_id < 1 ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_order_id', 'Invalid order ID.', 400 );
		}
		try {
			$order = wc_get_order( $order_id );
		} catch ( \Throwable $error ) {
			$order = null;
		}
		if ( ! $order || ! is_object( $order ) || ! class_exists( '\\WC_Order' ) || ! ( $order instanceof \WC_Order ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_order_not_found', 'Order not found.', 404 );
		}
		if ( ! $this->classify_order_access( $order, $vendor_id ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_order_not_found', 'Order not found.', 404 );
		}
		return $order;
	}

	/**
	 * @return \WP_Error|array<string,mixed>
	 */
	public function transition( $order_id, $vendor_id, $action ) {
		$order = $this->owned_order( $order_id, $vendor_id );
		if ( is_wp_error( $order ) ) {
			return $order;
		}
		$current = $this->read_state( $order );
		$next = GFVW_Response_Normalizer::next_state( $current, $action );
		if ( ! $next ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_transition', 'This fulfillment transition is not available.', 409 );
		}

		// Reload immediately before saving so stale actions cannot skip a transition.
		$latest = $this->owned_order( $order_id, $vendor_id );
		if ( is_wp_error( $latest ) ) {
			return $latest;
		}
		if ( $this->read_state( $latest ) !== $current ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_transition', 'This fulfillment transition is stale.', 409 );
		}

		$audit = self::append_audit_entry( $latest->get_meta( self::AUDIT_META, true ), array(
			'vendor_user_id' => absint( $vendor_id ),
			'action' => sanitize_key( $action ),
			'previous_state' => $current,
			'new_state' => $next,
			'timestamp' => gmdate( 'c' ),
		) );
		$latest->update_meta_data( self::FULFILLMENT_META, $next );
		$latest->update_meta_data( self::AUDIT_META, $audit );
		$latest->save();
		return GFVW_Response_Normalizer::normalize_order( $latest, $next );
	}

	public function read_state( $order ) {
		$value = method_exists( $order, 'get_meta' ) ? $order->get_meta( self::FULFILLMENT_META, true ) : '';
		return GFVW_Response_Normalizer::normalize_state( $value ?: GFVW_Response_Normalizer::STATE_NEW );
	}

	/**
	 * Pure, bounded audit append helper used by production code and tests.
	 *
	 * @param mixed $history Existing history.
	 * @param array<string,mixed> $event Event data.
	 * @return array<int,array<string,mixed>>
	 */
	public static function append_audit_entry( $history, array $event ) {
		$history = is_array( $history ) ? array_values( $history ) : array();
		$safe = array(
			'vendor_user_id' => absint( $event['vendor_user_id'] ?? 0 ),
			'action' => sanitize_key( $event['action'] ?? '' ),
			'previous_state' => GFVW_Response_Normalizer::normalize_state( $event['previous_state'] ?? '' ),
			'new_state' => GFVW_Response_Normalizer::normalize_state( $event['new_state'] ?? '' ),
			'timestamp' => sanitize_text_field( $event['timestamp'] ?? '' ),
		);
		$last = end( $history );
		if ( is_array( $last ) && isset( $last['vendor_user_id'], $last['action'], $last['previous_state'], $last['new_state'] ) && $last['vendor_user_id'] === $safe['vendor_user_id'] && $last['action'] === $safe['action'] && $last['previous_state'] === $safe['previous_state'] && $last['new_state'] === $safe['new_state'] ) {
			return $history;
		}
		$history[] = $safe;
		return array_slice( $history, -self::MAX_AUDIT_ENTRIES );
	}

	private function resolve_vendor_id( $order ) {
		$function = $this->find_function( array( 'dokan_get_seller_id_by_order', 'dokan_get_vendor_id_by_order', 'dokan_get_seller_id_by_suborder', 'dokan_get_vendor_id_by_suborder' ) );
		if ( ! $function ) {
			return 0;
		}
		try {
			$value = call_user_func( $function, $order );
			return is_numeric( $value ) ? absint( $value ) : 0;
		} catch ( \Throwable $error ) {
			return 0;
		}
	}

	private function verify_seller_order_helper( $vendor_id, $order_id ) {
		$function = $this->find_function( array( 'dokan_is_seller_has_order', 'dokan_seller_has_order', 'dokan_is_seller_order' ) );
		if ( ! $function ) {
			return false;
		}
		try {
			return (bool) call_user_func( $function, absint( $vendor_id ), absint( $order_id ) );
		} catch ( \Throwable $error ) {
			return false;
		}
	}

	private function verify_suborder_helper( $order ) {
		$function = $this->find_function( array( 'dokan_is_sub_order', 'dokan_is_suborder', 'dokan_is_order_suborder' ) );
		if ( ! $function ) {
			return null;
		}
		try {
			return (bool) call_user_func( $function, $order );
		} catch ( \Throwable $error ) {
			return null;
		}
	}

	/**
	 * Classify an already loaded order using one fail-closed ownership check.
	 *
	 * @return string|null vendor_suborder, single_vendor_order, or null when denied.
	 */
	private function classify_order_access( $order, $vendor_id ) {
		$vendor_id = absint( $vendor_id );
		if ( $vendor_id < 1 || ! class_exists( '\\WC_Order' ) || ! ( $order instanceof \WC_Order ) ) {
			return null;
		}
		if ( ! $this->is_vendor_user( $vendor_id ) ) {
			return null;
		}
		if ( ! method_exists( $order, 'get_id' ) || ! method_exists( $order, 'get_parent_id' ) || ! method_exists( $order, 'get_meta' ) || ! method_exists( $order, 'get_status' ) ) {
			return null;
		}

		$order_id = absint( $order->get_id() );
		if ( $order_id < 1 || 'trash' === sanitize_key( (string) $order->get_status() ) ) {
			return null;
		}

		$resolved_vendor = $this->resolve_vendor_id( $order );
		if ( $resolved_vendor < 1 || $resolved_vendor !== $vendor_id || ! $this->verify_seller_order_helper( $vendor_id, $order_id ) ) {
			return null;
		}

		$sub_order = $this->verify_suborder_helper( $order );
		if ( null === $sub_order ) {
			return null;
		}
		$parent_id = absint( $order->get_parent_id() );
		if ( $sub_order ) {
			return $parent_id > 0 ? 'vendor_suborder' : null;
		}
		if ( $parent_id > 0 || $this->has_sub_order_meta( $order ) ) {
			return null;
		}
		return 'single_vendor_order';
	}

	private function has_sub_order_meta( $order ) {
		$value = $order->get_meta( 'has_sub_order', true );
		if ( is_bool( $value ) ) {
			return $value;
		}
		if ( is_numeric( $value ) ) {
			return 0 !== (int) $value;
		}
		if ( is_string( $value ) ) {
			$value = strtolower( trim( $value ) );
			return '' !== $value && ! in_array( $value, array( '0', 'false', 'no', 'off' ), true );
		}
		return ! empty( $value );
	}

	private function modern_order_service() {
		if ( ! function_exists( 'dokan' ) ) {
			return null;
		}
		try {
			$dokan = dokan();
			if ( ! is_object( $dokan ) || ! isset( $dokan->order ) ) {
				return null;
			}
			$order_service = $dokan->order;
			return is_object( $order_service ) && is_callable( array( $order_service, 'all' ) ) ? $order_service : null;
		} catch ( \Throwable $error ) {
			return null;
		}
	}

	private function listing_values( $result ) {
		if ( is_array( $result ) ) {
			return array_values( $result );
		}
		if ( $result instanceof \Traversable ) {
			return iterator_to_array( $result, false );
		}
		return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Vendor order service returned an unsupported result.', 503 );
	}

	private function listing_order_id( $value ) {
		if ( is_int( $value ) || ( is_string( $value ) && ctype_digit( $value ) ) ) {
			return absint( $value );
		}
		if ( $value instanceof \WC_Order ) {
			return method_exists( $value, 'get_id' ) ? absint( $value->get_id() ) : 0;
		}
		return 0;
	}

	private function find_function( array $candidates ) {
		foreach ( $candidates as $candidate ) {
			if ( function_exists( $candidate ) ) {
				return $candidate;
			}
		}
		return null;
	}
}
