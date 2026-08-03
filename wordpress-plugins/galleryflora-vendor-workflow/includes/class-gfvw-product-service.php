<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

final class GFVW_Product_Service {
	const DISABLED_META = '_gfvw_vendor_disabled';
	const PREVIOUS_STATUS_META = '_gfvw_previous_product_status';

	public function dependencies_available() {
		return function_exists( 'wc_get_product' ) && ( function_exists( 'dokan_is_user_seller' ) || function_exists( 'dokan_is_seller' ) );
	}

	public function is_vendor_user( $user_id ) {
		$function = function_exists( 'dokan_is_user_seller' ) ? 'dokan_is_user_seller' : ( function_exists( 'dokan_is_seller' ) ? 'dokan_is_seller' : null );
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
	 * @return \WP_Error|array{items:array,total:int,total_pages:int}
	 */
	public function list_products( $vendor_id, $page, $per_page, $availability = 'all' ) {
		if ( ! $this->dependencies_available() ) {
			return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Vendor products are unavailable.', 503 );
		}

		$availability = in_array( $availability, array( 'all', 'active', 'disabled', 'out_of_stock' ), true ) ? $availability : 'all';
		$query = new \WP_Query(
			array(
				'author' => absint( $vendor_id ),
				'fields' => 'ids',
				'no_found_rows' => true,
				'post_status' => array( 'publish', 'draft' ),
				'post_type' => 'product',
				'posts_per_page' => -1,
			)
		);
		$products = array();
		foreach ( $query->posts as $product_id ) {
			$product = wc_get_product( $product_id );
			if ( ! $product || ! is_object( $product ) || ! $this->owned_product( $product, $vendor_id ) ) {
				continue;
			}
			$enabled = ! $this->is_disabled( $product );
			if ( ! $enabled && 'draft' !== get_post_status( $product_id ) ) {
				continue;
			}
			if ( ! $enabled && 'active' === $availability ) {
				continue;
			}
			if ( $enabled && 'disabled' === $availability ) {
				continue;
			}
			if ( 'out_of_stock' === $availability && ( ! method_exists( $product, 'is_in_stock' ) || $product->is_in_stock() ) ) {
				continue;
			}
			$products[] = $this->normalize_product( $product, $enabled );
		}

		$total = count( $products );
		$page = max( 1, absint( $page ) );
		$per_page = max( 1, min( 50, absint( $per_page ) ) );
		$offset = ( $page - 1 ) * $per_page;
		return array(
			'items' => array_slice( $products, $offset, $per_page ),
			'total' => $total,
			'total_pages' => $total ? (int) ceil( $total / $per_page ) : 0,
		);
	}

	/**
	 * @return \WP_Error|array<string,mixed>
	 */
	public function set_availability( $product_id, $vendor_id, $enabled ) {
		if ( ! $this->dependencies_available() ) {
			return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Vendor products are unavailable.', 503 );
		}
		$product = wc_get_product( absint( $product_id ) );
		if ( ! $product || ! $this->owned_product( $product, $vendor_id ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_product_not_found', 'Product not found.', 404 );
		}

		$post_status = get_post_status( $product->get_id() );
		$disabled = $this->is_disabled( $product );
		if ( $enabled ) {
			if ( ! $disabled && 'publish' === $post_status ) {
				return $this->normalize_product( $product, true );
			}
			$previous = sanitize_key( (string) $product->get_meta( self::PREVIOUS_STATUS_META, true ) );
			if ( ! $disabled || 'publish' !== $previous || 'draft' !== $post_status ) {
				return GFVW_Response_Normalizer::error( 'gfvw_invalid_product_state', 'Product cannot be enabled from its current state.', 409 );
			}
			$updated = wp_update_post( array( 'ID' => $product->get_id(), 'post_status' => 'publish' ), true );
			if ( is_wp_error( $updated ) ) {
				return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Product availability could not be updated.', 503 );
			}
			$product->delete_meta_data( self::DISABLED_META );
			$product->delete_meta_data( self::PREVIOUS_STATUS_META );
			$product->save();
			wc_delete_product_transients( $product->get_id() );
			return $this->normalize_product( $product, true );
		}

		if ( $disabled && 'draft' === $post_status ) {
			return $this->normalize_product( $product, false );
		}
		if ( 'publish' !== $post_status ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_product_state', 'Only published products can be disabled.', 409 );
		}
		$updated = wp_update_post( array( 'ID' => $product->get_id(), 'post_status' => 'draft' ), true );
		if ( is_wp_error( $updated ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Product availability could not be updated.', 503 );
		}
		$product->update_meta_data( self::DISABLED_META, '1' );
		$product->update_meta_data( self::PREVIOUS_STATUS_META, 'publish' );
		$product->save();
		wc_delete_product_transients( $product->get_id() );
		return $this->normalize_product( $product, false );
	}

	private function owned_product( $product, $vendor_id ) {
		return method_exists( $product, 'get_id' ) && absint( get_post_field( 'post_author', $product->get_id() ) ) === absint( $vendor_id );
	}

	private function is_disabled( $product ) {
		return '1' === (string) $product->get_meta( self::DISABLED_META, true );
	}

	private function normalize_product( $product, $enabled ) {
		$id = absint( $product->get_id() );
		$image = method_exists( $product, 'get_image_id' ) ? wp_get_attachment_image_url( absint( $product->get_image_id() ), 'woocommerce_thumbnail' ) : false;
		$stock_quantity = method_exists( $product, 'get_stock_quantity' ) ? $product->get_stock_quantity() : null;
		return array(
			'id' => $id,
			'name' => sanitize_text_field( (string) $product->get_name() ),
			'image' => $image ? esc_url_raw( $image ) : null,
			'price' => method_exists( $product, 'get_price' ) ? sanitize_text_field( (string) $product->get_price() ) : null,
			'currency' => function_exists( 'get_woocommerce_currency' ) ? sanitize_text_field( get_woocommerce_currency() ) : null,
			'stock_status' => method_exists( $product, 'get_stock_status' ) ? sanitize_key( (string) $product->get_stock_status() ) : 'unknown',
			'stock_quantity' => is_numeric( $stock_quantity ) ? (int) $stock_quantity : null,
			'enabled' => (bool) $enabled,
			'toggle_allowed' => true,
		);
	}
}
