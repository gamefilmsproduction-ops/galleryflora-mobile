<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

final class GFVW_Response_Normalizer {
	const STATE_NEW = 'new';
	const STATE_ACCEPTED = 'accepted';
	const STATE_PREPARING = 'preparing';
	const STATE_READY = 'ready_for_dispatch';
	const STATE_HANDED = 'handed_to_delivery';

	const ACTION_ACCEPT = 'accept';
	const ACTION_START_PREPARING = 'start_preparing';
	const ACTION_MARK_READY = 'mark_ready';
	const ACTION_HAND_TO_DELIVERY = 'hand_to_delivery';

	/**
	 * @return string[]
	 */
	public static function allowed_actions() {
		return array(
			self::ACTION_ACCEPT,
			self::ACTION_START_PREPARING,
			self::ACTION_MARK_READY,
			self::ACTION_HAND_TO_DELIVERY,
		);
	}

	/**
	 * @return string[]
	 */
	public static function allowed_states() {
		return array(
			self::STATE_NEW,
			self::STATE_ACCEPTED,
			self::STATE_PREPARING,
			self::STATE_READY,
			self::STATE_HANDED,
		);
	}

	/**
	 * @return array<string,string>
	 */
	public static function action_map() {
		return array(
			self::STATE_NEW . '|' . self::ACTION_ACCEPT => self::STATE_ACCEPTED,
			self::STATE_ACCEPTED . '|' . self::ACTION_START_PREPARING => self::STATE_PREPARING,
			self::STATE_PREPARING . '|' . self::ACTION_MARK_READY => self::STATE_READY,
			self::STATE_READY . '|' . self::ACTION_HAND_TO_DELIVERY => self::STATE_HANDED,
		);
	}

	public static function next_state( $state, $action ) {
		$map = self::action_map();
		$key = (string) $state . '|' . (string) $action;
		return isset( $map[ $key ] ) ? $map[ $key ] : null;
	}

	public static function next_action( $state ) {
		$map = array(
			self::STATE_NEW => self::ACTION_ACCEPT,
			self::STATE_ACCEPTED => self::ACTION_START_PREPARING,
			self::STATE_PREPARING => self::ACTION_MARK_READY,
			self::STATE_READY => self::ACTION_HAND_TO_DELIVERY,
			self::STATE_HANDED => null,
		);
		return array_key_exists( (string) $state, $map ) ? $map[ (string) $state ] : null;
	}

	public static function normalize_state( $value ) {
		return in_array( $value, self::allowed_states(), true ) ? $value : 'unknown';
	}

	public static function error( $code, $message, $status ) {
		return new \WP_Error( $code, $message, array( 'status' => (int) $status ) );
	}

	/**
	 * Normalize only vendor-safe order fields. No customer or payment data is read.
	 *
	 * @param object $order WooCommerce order object.
	 * @param string $state Fulfillment state.
	 * @return array<string,mixed>
	 */
	public static function normalize_order( $order, $state ) {
		$normalized_state = self::normalize_state( $state );
		$date = method_exists( $order, 'get_date_created' ) ? $order->get_date_created() : null;
		$date_value = null;
		if ( $date && method_exists( $date, 'format' ) ) {
			$date_value = $date->format( 'c' );
		}

		$line_items = array();
		if ( method_exists( $order, 'get_items' ) ) {
			foreach ( $order->get_items() as $item_id => $item ) {
				if ( ! is_object( $item ) ) {
					continue;
				}
				$name = method_exists( $item, 'get_name' ) ? sanitize_text_field( (string) $item->get_name() ) : '';
				if ( '' === $name ) {
					continue;
				}
				$product_id = method_exists( $item, 'get_product_id' ) ? absint( $item->get_product_id() ) : 0;
				$quantity = method_exists( $item, 'get_quantity' ) ? max( 1, (int) $item->get_quantity() ) : 1;
				$total = method_exists( $item, 'get_total' ) ? (string) $item->get_total() : '';
				$line_items[] = array(
					'id' => absint( $item_id ),
					'product_id' => $product_id,
					'name' => $name,
					'quantity' => $quantity,
					'total' => sanitize_text_field( $total ),
				);
			}
		}

		return array(
			'id' => absint( $order->get_id() ),
			'number' => method_exists( $order, 'get_order_number' ) ? sanitize_text_field( (string) $order->get_order_number() ) : '',
			'date' => $date_value,
			'woo_status' => method_exists( $order, 'get_status' ) ? sanitize_key( (string) $order->get_status() ) : 'unknown',
			'fulfillment_state' => $normalized_state,
			'allowed_next_action' => self::next_action( $normalized_state ),
			'currency' => method_exists( $order, 'get_currency' ) ? sanitize_text_field( (string) $order->get_currency() ) : '',
			'vendor_total' => method_exists( $order, 'get_total' ) ? sanitize_text_field( (string) $order->get_total() ) : '',
			'line_items' => $line_items,
		);
	}
}
