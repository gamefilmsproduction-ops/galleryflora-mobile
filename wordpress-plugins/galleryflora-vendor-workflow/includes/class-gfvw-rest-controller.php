<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

final class GFVW_REST_Controller {
	private static $service;
	private static $product_service;
	private static $account_service;
	private static $chat_service;
	private static $attachment_stream;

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
			'/account/orders/(?P<id>[0-9]+)/chat',
			array(
				'methods' => \WP_REST_Server::CREATABLE,
				'callback' => array( __CLASS__, 'open_chat' ),
				'permission_callback' => array( __CLASS__, 'chat_permission' ),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/account/chats',
			array(
				'methods' => \WP_REST_Server::READABLE,
				'callback' => array( __CLASS__, 'list_chats' ),
				'permission_callback' => array( __CLASS__, 'chat_permission' ),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/account/chats/(?P<id>[0-9]+)/messages',
			array(
				'methods' => \WP_REST_Server::READABLE,
				'callback' => array( __CLASS__, 'get_chat_messages' ),
				'permission_callback' => array( __CLASS__, 'chat_permission' ),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/account/chats/(?P<id>[0-9]+)/messages',
			array(
				'methods' => \WP_REST_Server::CREATABLE,
				'callback' => array( __CLASS__, 'send_chat_message' ),
				'permission_callback' => array( __CLASS__, 'chat_permission' ),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/account/chats/(?P<id>[0-9]+)/read',
			array(
				'methods' => \WP_REST_Server::CREATABLE,
				'callback' => array( __CLASS__, 'mark_chat_read' ),
				'permission_callback' => array( __CLASS__, 'chat_permission' ),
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

	public static function register_attachment_routes() {
		register_rest_route(
			'galleryflora/v1',
			'/account/chats/(?P<id>[0-9]+)/image-messages',
			array(
				'methods' => \WP_REST_Server::CREATABLE,
				'callback' => array( __CLASS__, 'send_chat_image_message' ),
				'permission_callback' => array( __CLASS__, 'chat_permission' ),
			)
		);
		register_rest_route(
			'galleryflora/v1',
			'/account/chats/(?P<id>[0-9]+)/attachments/(?P<attachment_id>[0-9]+)',
			array(
				'methods' => \WP_REST_Server::READABLE,
				'callback' => array( __CLASS__, 'download_chat_attachment' ),
				'permission_callback' => array( __CLASS__, 'chat_permission' ),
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

	public static function chat_permission( $request ) {
		$user = wp_get_current_user();
		if ( ! $user || ! $user->exists() ) {
			return GFVW_Response_Normalizer::error( 'gfvw_auth_required', 'Authentication required.', 401 );
		}
		return true;
	}

	public static function open_chat( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$result = self::chat_service()->open_conversation( absint( $request['id'] ), (int) $user->ID );
		return self::chat_response( $result );
	}

	public static function list_chats( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$page = self::pagination_value( $request, 'page', 1, 10000 );
		$per_page = self::pagination_value( $request, 'per_page', 20, 50 );
		if ( is_wp_error( $page ) ) {
			return $page;
		}
		if ( is_wp_error( $per_page ) ) {
			return $per_page;
		}
		$result = self::chat_service()->list_conversations( (int) $user->ID, $page, $per_page );
		return self::chat_response( $result );
	}

	public static function get_chat_messages( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$before_id = $request->get_param( 'before_id' );
		if ( null === $before_id || '' === $before_id ) {
			$before_id = 0;
		} elseif ( ! self::positive_integer( $before_id ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_cursor', 'The message cursor is invalid.', 400 );
		}
		$per_page = self::pagination_value( $request, 'per_page', 30, 50 );
		if ( is_wp_error( $per_page ) ) {
			return $per_page;
		}
		$result = self::chat_service()->fetch_conversation_messages( absint( $request['id'] ), (int) $user->ID, (int) $before_id, $per_page );
		return self::chat_response( $result );
	}

	public static function send_chat_message( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$authorization = self::chat_service()->authorize_conversation_access( absint( $request['id'] ), (int) $user->ID );
		if ( is_wp_error( $authorization ) ) {
			return $authorization;
		}
		$body = $request->get_json_params();
		if ( ! is_array( $body ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_message', 'A text message is required.', 400 );
		}
		$keys = array_keys( $body );
		$unsupported = array_intersect( $keys, array( 'attachment', 'attachments', 'media', 'files' ) );
		if ( $unsupported ) {
			return GFVW_Response_Normalizer::error( 'gfvw_attachments_not_supported', 'Attachments are not supported.', 400 );
		}
		if ( array_diff( $keys, array( 'text', 'client_nonce' ) ) || ! array_key_exists( 'text', $body ) || ! is_string( $body['text'] ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_message', 'A text message is required.', 400 );
		}
		$nonce = array_key_exists( 'client_nonce', $body ) ? $body['client_nonce'] : null;
		if ( null !== $nonce && ! is_string( $nonce ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_message', 'The message is invalid.', 400 );
		}
		$result = self::chat_service()->send_conversation_message( absint( $request['id'] ), (int) $user->ID, $body['text'], $nonce );
		return self::chat_response( $result );
	}

	public static function mark_chat_read( \WP_REST_Request $request ) {
		$body = $request->get_json_params();
		if ( ! is_array( $body ) || 1 !== count( $body ) || ! array_key_exists( 'last_read_message_id', $body ) || ! self::positive_integer( $body['last_read_message_id'] ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_cursor', 'The read cursor is invalid.', 400 );
		}
		$user = wp_get_current_user();
		$result = self::chat_service()->mark_conversation_read( absint( $request['id'] ), (int) $user->ID, $body['last_read_message_id'] );
		return self::chat_response( $result );
	}

	public static function send_chat_image_message( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$authorization = self::chat_service()->authorize_conversation_access( absint( $request['id'] ), (int) $user->ID );
		if ( is_wp_error( $authorization ) ) {
			return $authorization;
		}
		$files = method_exists( $request, 'get_file_params' ) ? $request->get_file_params() : array();
		if ( ! is_array( $files ) || 1 !== count( $files ) || ! isset( $files['image'] ) || ! is_array( $files['image'] ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_image', 'An image upload is required.', 400 );
		}
		$params = method_exists( $request, 'get_params' ) ? $request->get_params() : array();
		$params = is_array( $params ) ? $params : array();
		$unsupported = array_diff( array_keys( $params ), array( 'id', 'text', 'client_nonce' ) );
		if ( $unsupported || ! array_key_exists( 'client_nonce', $params ) || ! is_string( $params['client_nonce'] ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_message', 'The image message is invalid.', 400 );
		}
		$caption = array_key_exists( 'text', $params ) ? $params['text'] : '';
		if ( ! is_string( $caption ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_message', 'The image message is invalid.', 400 );
		}
		$result = self::chat_service()->send_image_message( absint( $request['id'] ), (int) $user->ID, $files['image'], $caption, $params['client_nonce'] );
		return self::chat_response( $result );
	}

	public static function download_chat_attachment( \WP_REST_Request $request ) {
		$user = wp_get_current_user();
		$result = self::chat_service()->get_attachment_for_user( absint( $request['id'] ), absint( $request['attachment_id'] ), (int) $user->ID );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		self::$attachment_stream = $result;
		return new \WP_REST_Response( null, 200 );
	}

	public static function serve_private_attachment( $served, $result, $request, $server ) {
		if ( ! is_array( self::$attachment_stream ) || ! is_object( $request ) || false === strpos( (string) $request->get_route(), '/account/chats/' ) ) {
			return $served;
		}
		$stream = self::$attachment_stream;
		self::$attachment_stream = null;
		if ( ! isset( $stream['file_path'], $stream['mime_type'], $stream['byte_size'] ) || ! is_file( $stream['file_path'] ) || ! is_readable( $stream['file_path'] ) ) {
			return self::stream_error( 404 );
		}
		$size = @filesize( $stream['file_path'] );
		if ( false === $size || (int) $size !== (int) $stream['byte_size'] ) {
			return self::stream_error( 404 );
		}
		if ( function_exists( 'nocache_headers' ) ) {
			nocache_headers();
		}
		if ( function_exists( 'status_header' ) ) {
			status_header( 200 );
		}
		header( 'Content-Type: ' . sanitize_text_field( $stream['mime_type'] ) );
		header( 'Content-Length: ' . (int) $size );
		header( 'Content-Disposition: inline; filename="galleryflora-chat-' . (int) $stream['attachment_id'] . '.bin"' );
		header( 'Cache-Control: private, no-store' );
		header( 'Pragma: no-cache' );
		header( 'X-Content-Type-Options: nosniff' );
		@readfile( $stream['file_path'] );
		return true;
	}

	private static function stream_error( $status ) {
		if ( function_exists( 'status_header' ) ) {
			status_header( (int) $status );
		}
		header( 'Content-Type: application/json; charset=UTF-8' );
		header( 'Cache-Control: private, no-store' );
		echo function_exists( 'wp_json_encode' ) ? wp_json_encode( array( 'code' => 'gfvw_chat_not_found', 'message' => 'Chat attachment was not found.', 'data' => array( 'status' => (int) $status ) ) ) : '{}';
		return true;
	}

	private static function chat_response( $result ) {
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		$response = new \WP_REST_Response( $result, 200 );
		$response->header( 'Cache-Control', 'private, no-store' );
		return $response;
	}

	private static function pagination_value( $request, $name, $default, $maximum ) {
		$value = $request->get_param( $name );
		if ( null === $value || '' === $value ) {
			return $default;
		}
		if ( ! self::positive_integer( $value ) ) {
			return GFVW_Response_Normalizer::error( 'gfvw_invalid_pagination', 'Pagination is invalid.', 400 );
		}
		return min( $maximum, (int) $value );
	}

	private static function positive_integer( $value ) {
		return is_int( $value ) ? $value > 0 : ( is_string( $value ) && ctype_digit( $value ) && (int) $value > 0 );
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

	private static function chat_service() {
		if ( ! self::$chat_service ) {
			self::$chat_service = new GFVW_Chat_Service();
		}
		return self::$chat_service;
	}
}
