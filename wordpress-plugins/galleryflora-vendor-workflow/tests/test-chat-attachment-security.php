<?php

/**
 * Deterministic authorization, nonce and response privacy checks for image
 * messages. No WordPress installation, HTTP request or live database is used.
 */

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/' );
}
if ( ! defined( 'GFVW_CHAT_ATTACHMENT_STORAGE_ROOT' ) ) {
	define( 'GFVW_CHAT_ATTACHMENT_STORAGE_ROOT', sys_get_temp_dir() . '/gfvw-chat-attachment-security-' . getmypid() );
}
if ( ! class_exists( 'WP_Error' ) ) {
	class WP_Error {
		private $code;
		private $data;
		public function __construct( $code, $message = '', $data = array() ) { $this->code = $code; $this->data = $data; }
		public function get_error_code() { return $this->code; }
		public function get_error_data() { return $this->data; }
	}
}
if ( ! function_exists( 'is_wp_error' ) ) {
	function is_wp_error( $value ) { return $value instanceof WP_Error; }
}
if ( ! function_exists( 'absint' ) ) {
	function absint( $value ) { return abs( (int) $value ); }
}
if ( ! function_exists( 'sanitize_text_field' ) ) {
	function sanitize_text_field( $value ) { return trim( strip_tags( (string) $value ) ); }
}
if ( ! function_exists( 'sanitize_key' ) ) {
	function sanitize_key( $value ) { return strtolower( preg_replace( '/[^a-z0-9_\-]/', '', (string) $value ) ); }
}
if ( ! function_exists( 'get_userdata' ) ) {
	function get_userdata( $user_id ) { return (object) array( 'roles' => array( 30 === (int) $user_id ? 'seller' : 'customer' ), 'display_name' => 'Test user' ); }
}
require_once __DIR__ . '/../includes/class-gfvw-response-normalizer.php';
require_once __DIR__ . '/../includes/class-gfvw-chat-attachment-service.php';
require_once __DIR__ . '/../includes/class-gfvw-chat-service.php';

class GFVW_Test_Security_Order {
	public function get_id() { return 100; }
	public function get_customer_id() { return 20; }
	public function get_order_number() { return '100'; }
	public function get_status() { return 'on-hold'; }
}

class GFVW_Test_Security_Order_Service {
	public function resolve_chat_order( $order_id ) { return 100 === (int) $order_id ? array( 'order' => new GFVW_Test_Security_Order(), 'vendor_id' => 30, 'classification' => 'single_vendor_order' ) : new WP_Error( 'gfvw_chat_not_found' ); }
}

class GFVW_Test_Security_Repository {
	public $nonce_message;
	public $stored_message;
	public $store_calls = 0;
	public function schema_ready() { return true; }
	public function find_conversation_by_id( $conversation_id ) { return array( 'id' => 1, 'order_id' => 100, 'buyer_user_id' => 20, 'vendor_user_id' => 30, 'status' => 'open', 'updated_at' => null ); }
	public function participants_match( $conversation, $order_id, $buyer_user_id, $vendor_user_id ) { return is_array( $conversation ) && 100 === (int) $order_id && 20 === (int) $buyer_user_id && 30 === (int) $vendor_user_id; }
	public function find_message_by_nonce( $conversation_id, $sender_user_id, $client_nonce ) { return $this->nonce_message; }
	public function find_message_with_attachments( $message_id ) { return $this->stored_message; }
	public function count_recent_image_messages( $conversation_id, $sender_user_id, $since ) { return 0; }
}

class GFVW_Test_Security_Attachment_Service {
	public $store_calls = 0;
	public function store_normalized_image( $file ) { $this->store_calls++; return array(); }
	public function delete_stored_file( $metadata ) {}
	public function get_private_attachment( $repository, $conversation_id, $attachment_id, $user_id ) { return new WP_Error( 'gfvw_chat_not_found', 'Chat attachment was not found.', array( 'status' => 404 ) ); }
}

$assertions = 0;
$assert = static function ( $condition, $message ) use ( &$assertions ) {
	$assertions++;
	if ( ! $condition ) {
		fwrite( STDERR, "FAIL: {$message}\n" );
		exit( 1 );
	}
};
$code = static function ( $value ) { return is_wp_error( $value ) ? $value->get_error_code() : null; };
$repository = new GFVW_Test_Security_Repository();
$attachments = new GFVW_Test_Security_Attachment_Service();
$service = new \GFVW\GFVW_Chat_Service( $repository, new GFVW_Test_Security_Order_Service(), $attachments );
$reflection = new ReflectionObject( $service );
$normalize = $reflection->getMethod( 'normalize_message_for_user' );
$normalize->setAccessible( true );
$message = $normalize->invoke( $service, array( 'id' => 7, 'conversation_id' => 1, 'sender_user_id' => 20, 'body' => 'caption', 'attachment_count' => 1, 'attachments' => array( array( 'id' => 9, 'storage_key' => 'aa/secret.png', 'checksum_sha256' => str_repeat( 'a', 64 ), 'mime_type' => 'image/png', 'byte_size' => 12, 'width' => 1, 'height' => 1 ) ), 'created_at' => null ), 20 );
$assert( is_array( $message ) && 1 === count( $message['attachments'] ), 'image message exposes one normalized descriptor' );
$assert( is_array( $message ) && ! isset( $message['attachments'][0]['storage_key'] ) && ! isset( $message['attachments'][0]['checksum_sha256'] ), 'storage key and checksum are excluded' );
$assert( is_array( $message ) && ! isset( $message['sender_user_id'] ) && ! isset( $message['conversation_id'] ), 'participant and internal conversation IDs are excluded' );
$repository->nonce_message = array( 'id' => 3, 'attachment_count' => 0 );
$conflict = $service->send_image_message( 1, 20, array(), '', 'text-nonce' );
$assert( 'gfvw_nonce_conflict' === $code( $conflict ), 'image nonce cannot attach to an existing text message' );
$assert( 0 === $attachments->store_calls, 'nonce conflict is rejected before file storage' );
$repository->nonce_message = array( 'id' => 8, 'attachment_count' => 1 );
$repository->stored_message = array( 'id' => 8, 'conversation_id' => 1, 'sender_user_id' => 20, 'body' => 'caption', 'attachment_count' => 1, 'attachments' => array( array( 'id' => 11, 'storage_key' => 'bb/file.png', 'checksum_sha256' => str_repeat( 'b', 64 ), 'mime_type' => 'image/png', 'byte_size' => 12, 'width' => 1, 'height' => 1 ) ) );
$retry = $service->send_image_message( 1, 20, array(), '', 'image-nonce' );
$assert( is_array( $retry ) && 8 === $retry['id'] && 1 === count( $retry['attachments'] ), 'same image nonce returns original message and attachment' );
$assert( 0 === $attachments->store_calls, 'idempotent retry does not store another file' );
$foreign = $service->send_image_message( 1, 31, array(), '', 'foreign-nonce' );
$assert( 'gfvw_chat_not_found' === $code( $foreign ), 'foreign participant is rejected before nonce or upload handling' );
$assert( 0 === $attachments->store_calls, 'foreign participant cannot invoke storage' );
$attachment_service = new \GFVW\GFVW_Chat_Attachment_Service();
$missing = $attachment_service->get_private_attachment( new class { public function find_attachment_for_user( $conversation_id, $attachment_id, $user_id ) { return null; } }, 1, 99, 20 );
$assert( 'gfvw_chat_not_found' === $code( $missing ), 'missing attachment is indistinguishable from foreign attachment' );
$traversal = $attachment_service->get_private_attachment( new class { public function find_attachment_for_user( $conversation_id, $attachment_id, $user_id ) { return array( 'id' => 1, 'storage_key' => '../secret', 'mime_type' => 'image/png', 'byte_size' => 1, 'checksum_sha256' => str_repeat( 'a', 64 ), 'width' => 1, 'height' => 1 ); } }, 1, 1, 20 );
$assert( 'gfvw_chat_not_found' === $code( $traversal ), 'path traversal storage key is rejected' );
$privacy = json_encode( $message );
foreach ( array( 'storage_key', 'checksum_sha256', 'sender_user_id', 'buyer_user_id', 'vendor_user_id', 'file_path', 'public_url' ) as $private_key ) {
	$assert( false === stripos( $privacy, $private_key ), "response excludes {$private_key}" );
}
echo "GFVW_CHAT_ATTACHMENT_SECURITY_TESTS_PASSED assertions={$assertions}\n";
