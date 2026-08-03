<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

final class GFVW_REST_Controller {
	private static $service;
	private static $product_service;
	private static $account_service;

	public static function register_routes() {
		register_rest_route(
			'galleryflora/v1',
			'/vendor/orders',
			array(
				'methods' => \WP_REST_Server::READABLE,
				'callback' => array( __CLASS__, 'list_orders' ),
				'permission_callback' => array( __CLASS__, 'vendor_permission' ),
				'args' => array(
					'page' => array( 'type' => 'integer', 'default' => 1, 'minimum' => 1 ),
					'per_page' => array( 'type' => 'integer', 'default' => 12, 'minimum' => 1, 'maximum' => 50 ),
				),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/account/orders',
			array(
				'methods' => \WP_REST_Server::READABLE,
				'callback' => array( __CLASS__, 'list_account_orders' ),
				'permission_callback' => array( __CLASS__, 'account_permission' ),
				'args' => array(
					'page' => array( 'type' => 'integer', 'default' => 1, 'minimum' => 1 ),
					'per_page' => array( 'type' => 'integer', 'default' => 12, 'minimum' => 1, 'maximum' => 50 ),
				),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/account/orders/(?P<id>[0-9]+)',
			array(
				'methods' => \WP_REST_Server::READABLE,
				'callback' => array( __CLASS__, 'get_account_order' ),
				'permission_callback' => array( __CLASS__, 'account_permission' ),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/account/addresses',
			array(
				array(
					'methods' => \WP_REST_Server::READABLE,
					'callback' => array( __CLASS__, 'account_addresses' ),
					'permission_callback' => array( __CLASS__, 'account_permission' ),
				),
				array(
					'methods' => \WP_REST_Server::EDITABLE,
					'callback' => array( __CLASS__, 'account_addresses' ),
					'permission_callback' => array( __CLASS__, 'account_permission' ),
				),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/account/profile',
			array(
				array(
					'methods' => \WP_REST_Server::READABLE,
					'callback' => array( __CLASS__, 'account_profile' ),
					'permission_callback' => array( __CLASS__, 'account_permission' ),
				),
				array(
					'methods' => \WP_REST_Server::EDITABLE,
					'callback' => array( __CLASS__, 'account_profile' ),
					'permission_callback' => array( __CLASS__, 'account_permission' ),
				),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/account/password',
			array(
				'methods' => \WP_REST_Server::CREATABLE,
				'callback' => array( __CLASS__, 'account_password' ),
				'permission_callback' => array( __CLASS__, 'account_permission' ),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/vendor/products',
			array(
				'methods' => \WP_REST_Server::READABLE,
				'callback' => array( __CLASS__, 'list_products' ),
				'permission_callback' => array( __CLASS__, 'product_permission' ),
				'args' => array(
					'page' => array( 'type' => 'integer', 'default' => 1, 'minimum' => 1 ),
					'per_page' => array( 'type' => 'integer', 'default' => 12, 'minimum' => 1, 'maximum' => 50 ),
					'availability' => array( 'type' => 'string', 'default' => 'all', 'enum' => array( 'all', 'active', 'disabled', 'out_of_stock' ) ),
				),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/vendor/products/(?P<id>[0-9]+)/availability',
			array(
				'methods' => \WP_REST_Server::CREATABLE,
				'callback' => array( __CLASS__, 'set_product_availability' ),
				'permission_callback' => array( __CLASS__, 'product_permission' ),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/vendor/orders/(?P<id>[0-9]+)/transition',
			array(
				'methods' => \WP_REST_Server::CREATABLE,
				'callback' => array( __CLASS__, 'transition' ),
				'permission_callback' => array( __CLASS__, 'vendor_permission' ),
			)
		);
	}

	public static function add_private_headers( $response, $server, $request ) {
		if ( 0 === strpos( $request->get_route(), '/galleryflora/v1/vendor/' ) || 0 === strpos( $request->get_route(), '/galleryflora/v1/account/' ) ) {
			$response->header( 'Cache-Control', 'private, no-store' );
		}
		return $response;
	}

	public static function account_permission( $request ) {
		$user = wp_get_current_user();
		if ( ! $user || ! $user->exists() ) {
			return GFVW_Response_Normalizer::error( 'gfvw_auth_required', 'Authentication required.', 401 );
		}
		if ( ! self::account_service()->is_buyer_user( $user->ID ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_buyer_required', 'Buyer access is required.', 403 );
		}
		return true;
	}

	public static function list_account_orders( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$result = self::account_service()->list_orders( $user->ID, $request->get_param( 'page' ), $request->get_param( 'per_page' ) );
		return is_wp_error( $result ) ? $result : new \WP_REST_Response( $result, 200 );
	}

	public static function get_account_order( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$result = self::account_service()->get_order( $user->ID, absint( $request['id'] ) );
		return is_wp_error( $result ) ? $result : new \WP_REST_Response( $result, 200 );
	}

	public static function account_addresses( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$result = \WP_REST_Server::READABLE === $request->get_method() ? self::account_service()->get_addresses( $user->ID ) : self::account_service()->update_addresses( $user->ID, $request->get_json_params() );
		return is_wp_error( $result ) ? $result : new \WP_REST_Response( $result, 200 );
	}

	public static function account_profile( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$result = \WP_REST_Server::READABLE === $request->get_method() ? self::account_service()->get_profile( $user->ID ) : self::account_service()->update_profile( $user->ID, $request->get_json_params() );
		return is_wp_error( $result ) ? $result : new \WP_REST_Response( $result, 200 );
	}

	public static function account_password( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$result = self::account_service()->update_password( $user->ID, $request->get_json_params() );
		return is_wp_error( $result ) ? $result : new \WP_REST_Response( $result, 200 );
	}

	public static function vendor_permission( $request ) {
		$user = wp_get_current_user();
		if ( ! $user || ! $user->exists() ) {
			return GFVW_Response_Normalizer::error( 'gfvw_auth_required', 'Authentication required.', 401 );
		}
		$service = self::service();
		if ( ! $service->dependencies_available() ) {
			return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Vendor order service is unavailable.', 503 );
		}
		if ( ! $service->is_vendor_user( $user->ID ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_vendor_required', 'Vendor access is required.', 403 );
		}
		return true;
	}

	public static function list_orders( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$page = max( 1, min( 10000, absint( $request->get_param( 'page' ) ) ) );
		$per_page = max( 1, min( 50, absint( $request->get_param( 'per_page' ) ) ) );
		$result = self::service()->list_orders( $user->ID, $page, $per_page );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		$response = new \WP_REST_Response(
			array(
				'items' => $result['orders'],
				'total' => $result['total'],
				'total_pages' => $result['total_pages'],
			),
			200
		);
		$response->header( 'Cache-Control', 'private, no-store' );
		return $response;
	}

	public static function transition( \WP_REST_Request $request ) {
		$body = $request->get_json_params();
		if ( ! is_array( $body ) || 1 !== count( $body ) || ! array_key_exists( 'action', $body ) || ! is_string( $body['action'] ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_action', 'A supported action is required.', 400 );
		}
		$action = sanitize_key( $body['action'] );
		if ( ! in_array( $action, GFVW_Response_Normalizer::allowed_actions(), true ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_action', 'A supported action is required.', 400 );
		}
		$order_id = absint( $request['id'] );
		if ( $order_id < 1 ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_order_id', 'Invalid order ID.', 400 );
		}
		$user = wp_get_current_user();
		$result = self::service()->transition( $order_id, $user->ID, $action );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		$response = new \WP_REST_Response( $result, 200 );
		$response->header( 'Cache-Control', 'private, no-store' );
		return $response;
	}

	public static function product_permission( $request ) {
		$user = wp_get_current_user();
		if ( ! $user || ! $user->exists() ) {
			return GFVW_Response_Normalizer::error( 'gfvw_auth_required', 'Authentication required.', 401 );
		}
		$service = self::product_service();
		if ( ! $service->dependencies_available() ) {
			return GFVW_Response_Normalizer::error( 'gfvw_dependencies_unavailable', 'Vendor products are unavailable.', 503 );
		}
		if ( ! $service->is_vendor_user( $user->ID ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_vendor_required', 'Vendor access is required.', 403 );
		}
		return true;
	}

	public static function list_products( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$page = max( 1, min( 10000, absint( $request->get_param( 'page' ) ) ) );
		$per_page = max( 1, min( 50, absint( $request->get_param( 'per_page' ) ) ) );
		$availability = sanitize_key( (string) $request->get_param( 'availability' ) );
		$result = self::product_service()->list_products( $user->ID, $page, $per_page, $availability );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		$response = new \WP_REST_Response( $result, 200 );
		$response->header( 'Cache-Control', 'private, no-store' );
		return $response;
	}

	public static function set_product_availability( \WP_REST_Request $request ) {
		$body = $request->get_json_params();
		if ( ! is_array( $body ) || 1 !== count( $body ) || ! array_key_exists( 'enabled', $body ) || ! is_bool( $body['enabled'] ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_product_body', 'A boolean enabled value is required.', 400 );
		}
		$user = wp_get_current_user();
		$result = self::product_service()->set_availability( absint( $request['id'] ), $user->ID, $body['enabled'] );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		$response = new \WP_REST_Response( $result, 200 );
		$response->header( 'Cache-Control', 'private, no-store' );
		return $response;
	}

	private static function service() {
		if ( ! self::$service ) {
			self::$service = new GFVW_Order_Service();
		}
		return self::$service;
	}

	private static function product_service() {
		if ( ! self::$product_service ) {
			self::$product_service = new GFVW_Product_Service();
		}
		return self::$product_service;
	}

	private static function account_service() {
		if ( ! self::$account_service ) {
			self::$account_service = new GFVW_Account_Service();
		}
		return self::$account_service;
	}
}
