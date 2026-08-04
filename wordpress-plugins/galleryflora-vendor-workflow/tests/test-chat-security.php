<?php

/**
 * Deterministic participant and service checks with narrow WordPress/Dokan
 * stubs. No live WordPress data is accessed.
 */

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/' );
}
if ( ! defined( 'ARRAY_A' ) ) {
	define( 'ARRAY_A', 'ARRAY_A' );
}

class WP_Error {
	private $code;
	private $message;
	private $data;

	public function __construct( $code, $message = '', $data = array() ) {
		$this->code = $code;
		$this->message = $message;
		$this->data = $data;
	}

	public function get_error_code() {
		return $this->code;
	}

	public function get_error_message() {
		return $this->message;
	}

	public function get_error_data() {
		return $this->data;
	}
}

function is_wp_error( $value ) {
	return $value instanceof WP_Error;
}

function absint( $value ) {
	return abs( (int) $value );
}

function sanitize_key( $value ) {
	return strtolower( preg_replace( '/[^a-z0-9_\-]/', '', (string) $value ) );
}

function get_userdata( $user_id ) {
	if ( isset( $GLOBALS['gfvw_chat_admin_ids'][ (int) $user_id ] ) ) {
		return (object) array( 'roles' => array( 'administrator' ) );
	}
	return (object) array( 'roles' => array( 'customer' ) );
}

class WC_Order {
}

class GFVW_Test_Order extends WC_Order {
	public $id;
	public $customer_id;
	public $parent_id = 0;
	public $status = 'on-hold';
	public $has_sub_order = false;

	public function __construct( $id, $customer_id, $parent_id = 0, $status = 'on-hold', $has_sub_order = false ) {
		$this->id = $id;
		$this->customer_id = $customer_id;
		$this->parent_id = $parent_id;
		$this->status = $status;
		$this->has_sub_order = $has_sub_order;
	}

	public function get_id() { return $this->id; }
	public function get_customer_id() { return $this->customer_id; }
	public function get_parent_id() { return $this->parent_id; }
	public function get_status() { return $this->status; }
	public function get_meta( $key, $single = true ) { return 'has_sub_order' === $key ? $this->has_sub_order : ''; }
}

$GLOBALS['gfvw_chat_orders'] = array();
$GLOBALS['gfvw_chat_vendor_id'] = 30;
$GLOBALS['gfvw_chat_sub_order'] = false;
$GLOBALS['gfvw_chat_seller_owns'] = true;
$GLOBALS['gfvw_chat_has_seller_resolver'] = true;
$GLOBALS['gfvw_chat_admin_ids'] = array();

function wc_get_order( $order_id ) {
	return $GLOBALS['gfvw_chat_orders'][ (int) $order_id ] ?? null;
}

function dokan_is_user_seller( $user_id ) {
	return in_array( (int) $user_id, array( 30, 31 ), true );
}

function dokan_get_seller_id_by_order( $order ) {
	return $GLOBALS['gfvw_chat_has_seller_resolver'] ? $GLOBALS['gfvw_chat_vendor_id'] : 0;
}

function dokan_is_seller_has_order( $vendor_id, $order_id ) {
	return $GLOBALS['gfvw_chat_seller_owns'] && (int) $vendor_id === (int) $GLOBALS['gfvw_chat_vendor_id'];
}

function dokan_is_sub_order( $order ) {
	return (bool) $GLOBALS['gfvw_chat_sub_order'];
}

require_once __DIR__ . '/../includes/class-gfvw-response-normalizer.php';
require_once __DIR__ . '/../includes/class-gfvw-order-service.php';
require_once __DIR__ . '/../includes/class-gfvw-chat-attachment-service.php';
require_once __DIR__ . '/../includes/class-gfvw-chat-service.php';

class GFVW_Test_Chat_Repository {
	public $schema = true;
	public $conversation;
	public $sent;
	public $insert_count = 0;

	public function schema_ready() { return $this->schema; }
	public function find_conversation( $order_id ) { return $this->conversation; }
	public function create_conversation( $order_id, $buyer_user_id, $vendor_user_id ) {
		$this->conversation = array(
			'id' => 1,
			'order_id' => $order_id,
			'buyer_user_id' => $buyer_user_id,
			'vendor_user_id' => $vendor_user_id,
			'last_message_id' => 0,
			'last_message_at' => null,
			'updated_at' => null,
		);
		return $this->conversation;
	}
	public function find_conversation_by_id( $conversation_id ) { return $this->conversation; }
	public function participants_match( $conversation, $order_id, $buyer_user_id, $vendor_user_id ) {
		return is_array( $conversation ) && (int) $conversation['order_id'] === (int) $order_id && (int) $conversation['buyer_user_id'] === (int) $buyer_user_id && (int) $conversation['vendor_user_id'] === (int) $vendor_user_id;
	}
	public function insert_text_message( $conversation_id, $sender_user_id, $body, $client_nonce = null ) {
		if ( ! $this->conversation || ! in_array( (int) $sender_user_id, array( (int) $this->conversation['buyer_user_id'], (int) $this->conversation['vendor_user_id'] ), true ) ) {
			return new WP_Error( 'gfvw_chat_not_found', 'Chat conversation was not found.', array( 'status' => 404 ) );
		}
		$body = is_string( $body ) ? trim( strip_tags( $body ) ) : '';
		if ( '' === $body ) {
			return new WP_Error( 'gfvw_invalid_message', 'A text message is required.', array( 'status' => 422 ) );
		}
		if ( strlen( $body ) > 4000 ) {
			return new WP_Error( 'gfvw_message_too_long', 'The message is too long.', array( 'status' => 422 ) );
		}
		$message_id = 10 + $this->insert_count;
		$this->insert_count++;
		$this->sent = array( 'sender_user_id' => $sender_user_id, 'body' => $body, 'client_nonce' => $client_nonce );
		$this->conversation['last_message_id'] = $message_id;
		$this->conversation['last_message_at'] = '2026-08-03 00:00:00';
		$this->conversation['updated_at'] = '2026-08-03 00:00:00';
		return array( 'id' => $message_id, 'conversation_id' => $conversation_id, 'sender_user_id' => $sender_user_id, 'body' => $body );
	}
	public function fetch_messages( $conversation_id, $before_id = 0, $limit = 50 ) { return array( 'items' => array(), 'has_more' => false, 'next_before_id' => null ); }
	public function advance_read_cursor( $conversation_id, $user_id, $last_read_message_id ) { return (int) $last_read_message_id; }
	public function unread_count( $conversation_id, $user_id ) { return 0; }
}

$assertions = 0;
$assert = static function ( $condition, $message ) use ( &$assertions ) {
	$assertions++;
	if ( ! $condition ) {
		fwrite( STDERR, "FAIL: {$message}\n" );
		exit( 1 );
	}
};
$error_code = static function ( $value ) { return is_wp_error( $value ) ? $value->get_error_code() : null; };
$order_service = new \GFVW\GFVW_Order_Service();
$repository = new GFVW_Test_Chat_Repository();
$service = new \GFVW\GFVW_Chat_Service( $repository, $order_service );

$GLOBALS['gfvw_chat_orders'][100] = new GFVW_Test_Order( 100, 20 );
$buyer = $service->resolve_order_participants( 100, 20 );
$assert( is_array( $buyer ) && 20 === $buyer['buyer_user_id'] && 30 === $buyer['vendor_user_id'], 'buyer resolves own single-vendor order' );
$vendor = $service->resolve_order_participants( 100, 30 );
$assert( is_array( $vendor ) && 30 === $vendor['vendor_user_id'], 'vendor resolves own single-vendor order' );
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 100, 21 ) ), 'foreign buyer is rejected' );
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 100, 31 ) ), 'foreign vendor is rejected' );
$assert( 'gfvw_auth_required' === $error_code( $service->resolve_order_participants( 100, 0 ) ), 'user ID zero is rejected' );
$assert( 'gfvw_invalid_order_id' === $error_code( $service->resolve_order_participants( 'bad', 20 ) ), 'malformed order ID is rejected' );
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 999, 20 ) ), 'missing order is rejected' );
$GLOBALS['gfvw_chat_orders'][101] = new GFVW_Test_Order( 101, 20, 0, 'trash' );
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 101, 20 ) ), 'trashed order is rejected' );
$GLOBALS['gfvw_chat_orders'][102] = new GFVW_Test_Order( 102, 0 );
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 102, 20 ) ), 'guest customer order is rejected' );
$assert( $GLOBALS['gfvw_chat_orders'][100] instanceof WC_Order, 'WC_Order subclass is accepted' );

$GLOBALS['gfvw_chat_sub_order'] = true;
$GLOBALS['gfvw_chat_orders'][103] = new GFVW_Test_Order( 103, 20, 100 );
$sub_order = $service->resolve_order_participants( 103, 20 );
$assert( is_array( $sub_order ) && 'vendor_suborder' === $sub_order['classification'], 'verified Dokan sub-order is accepted' );
$GLOBALS['gfvw_chat_sub_order'] = false;
$top_order = $service->resolve_order_participants( 100, 20 );
$assert( is_array( $top_order ) && 'single_vendor_order' === $top_order['classification'], 'single-vendor top-level order is accepted' );
$GLOBALS['gfvw_chat_sub_order'] = false;
$GLOBALS['gfvw_chat_orders'][104] = new GFVW_Test_Order( 104, 20, 0, 'on-hold', true );
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 104, 20 ) ), 'multi-vendor parent is rejected' );
$GLOBALS['gfvw_chat_sub_order'] = true;
$GLOBALS['gfvw_chat_orders'][105] = new GFVW_Test_Order( 105, 20, 100 );
$GLOBALS['gfvw_chat_vendor_id'] = 31;
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 105, 30 ) ), 'another vendor sub-order is rejected' );
$GLOBALS['gfvw_chat_vendor_id'] = 30;
$GLOBALS['gfvw_chat_has_seller_resolver'] = false;
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 100, 20 ) ), 'missing seller resolver is rejected' );
$GLOBALS['gfvw_chat_has_seller_resolver'] = true;
$GLOBALS['gfvw_chat_vendor_id'] = 0;
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 100, 20 ) ), 'seller resolver returning zero is rejected' );
$GLOBALS['gfvw_chat_vendor_id'] = 30;
$GLOBALS['gfvw_chat_seller_owns'] = false;
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 100, 20 ) ), 'ownership helper failure is rejected' );
$GLOBALS['gfvw_chat_seller_owns'] = true;
$GLOBALS['gfvw_chat_has_seller_resolver'] = false;
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 100, 20 ) ), 'unavailable Dokan dependency fails closed' );
$GLOBALS['gfvw_chat_has_seller_resolver'] = true;
$GLOBALS['gfvw_chat_sub_order'] = false;

$repository->conversation = array( 'id' => 1, 'order_id' => 999, 'buyer_user_id' => 20, 'vendor_user_id' => 30 );
$assert( 'gfvw_chat_not_found' === $error_code( $service->get_authorized_conversation( 100, 20 ) ), 'stored order mismatch is rejected' );
$repository->conversation = array( 'id' => 1, 'order_id' => 100, 'buyer_user_id' => 21, 'vendor_user_id' => 30 );
$assert( 'gfvw_chat_not_found' === $error_code( $service->get_authorized_conversation( 100, 20 ) ), 'stored buyer mismatch is rejected' );
$repository->conversation = array( 'id' => 1, 'order_id' => 100, 'buyer_user_id' => 20, 'vendor_user_id' => 31 );
$assert( 'gfvw_chat_not_found' === $error_code( $service->get_authorized_conversation( 100, 20 ) ), 'stored vendor mismatch is rejected' );
$repository->conversation = null;
$created = $service->get_or_create_authorized_conversation( 100, 20 );
$assert( is_array( $created ) && 20 === $created['buyer_user_id'] && 30 === $created['vendor_user_id'], 'authorized conversation is created from server participants' );
$assert( 20 === $service->resolve_order_participants( 100, 20 )['buyer_user_id'], 'client buyer ID cannot override ownership' );
$assert( 30 === $service->resolve_order_participants( 100, 20 )['vendor_user_id'], 'client vendor ID cannot override ownership' );
$sent = $service->send_text_message( 100, 20, 'hello', 'nonce-1' );
$assert( is_array( $sent ) && 20 === $repository->sent['sender_user_id'], 'sender ID is derived from authenticated caller' );
$empty_insert_count = $repository->insert_count;
$empty_last_message_state = serialize( array( $repository->conversation['last_message_id'], $repository->conversation['last_message_at'], $repository->conversation['updated_at'] ) );
$assert( 'gfvw_invalid_message' === $error_code( $service->send_text_message( 100, 20, '' ) ), 'authorized buyer empty message is rejected' );
$assert( 'gfvw_invalid_message' === $error_code( $service->send_text_message( 100, 20, '   ' ) ), 'authorized buyer whitespace message is rejected' );
$assert( 'gfvw_invalid_message' === $error_code( $service->send_text_message( 100, 30, '' ) ), 'authorized vendor empty message is rejected' );
$assert( $empty_insert_count === $repository->insert_count, 'empty message causes no insert' );
$assert( $empty_last_message_state === serialize( array( $repository->conversation['last_message_id'], $repository->conversation['last_message_at'], $repository->conversation['updated_at'] ) ), 'empty message does not update last-message state' );
$assert( is_array( $service->send_text_message( 100, 20, str_repeat( 'x', 4000 ) ) ), 'message of exactly 4000 characters is accepted' );
$assert( 'gfvw_message_too_long' === $error_code( $service->send_text_message( 100, 20, str_repeat( 'x', 4001 ) ) ), 'message over 4000 characters is rejected' );
$assert( 'gfvw_chat_not_found' === $error_code( $repository->insert_text_message( 1, 99, 'foreign sender' ) ), 'sender outside stored participants is rejected' );
$repository->conversation = null;
$foreign = $service->get_authorized_conversation( 100, 21 );
$nonexistent = $service->get_authorized_conversation( 999, 21 );
$assert( $error_code( $foreign ) === $error_code( $nonexistent ), 'foreign and nonexistent orders share the same sanitized error' );
$assert( ! isset( $buyer['email'], $buyer['address'], $buyer['payment'], $buyer['metadata'] ), 'participant result exposes no private order data' );
$GLOBALS['gfvw_chat_admin_ids'][20] = true;
$assert( 'gfvw_chat_not_found' === $error_code( $service->resolve_order_participants( 100, 20 ) ), 'administrator access is not automatic' );
$GLOBALS['gfvw_chat_admin_ids'] = array();
$repository->conversation = array( 'id' => 1, 'order_id' => 100, 'buyer_user_id' => 20, 'vendor_user_id' => 30 );
$page = $service->fetch_messages( 100, 20, 0, 50 );
$assert( is_array( $page ) && array_key_exists( 'items', $page ) && array_key_exists( 'next_before_id', $page ), 'message fetch returns cursor contract' );
$read = $service->mark_read( 100, 20, 10 );
$assert( is_array( $read ) && 10 === $read['last_read_message_id'], 'participant read cursor advances' );
$unread = $service->unread_count( 100, 20 );
$assert( is_array( $unread ) && 0 === $unread['unread_count'], 'unread count is participant scoped' );

echo "GFVW_CHAT_SECURITY_TESTS_PASSED assertions={$assertions}\n";
