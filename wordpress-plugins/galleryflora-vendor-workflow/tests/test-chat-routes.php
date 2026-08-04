<?php

/**
 * Deterministic REST registration and privacy checks. No WordPress HTTP
 * request or live database is used.
 */

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/' );
}
if ( ! defined( 'ARRAY_A' ) ) {
	define( 'ARRAY_A', 'ARRAY_A' );
}

class WP_Error {
	private $code;
	private $data;

	public function __construct( $code, $message = '', $data = array() ) {
		$this->code = $code;
		$this->data = $data;
	}

	public function get_error_code() { return $this->code; }
	public function get_error_data() { return $this->data; }
}

function is_wp_error( $value ) { return $value instanceof WP_Error; }
function absint( $value ) { return abs( (int) $value ); }
function sanitize_key( $value ) { return strtolower( preg_replace( '/[^a-z0-9_\-]/', '', (string) $value ) ); }
function sanitize_text_field( $value ) { return trim( strip_tags( (string) $value ) ); }

class WP_REST_Server {
	const READABLE = 'GET';
	const CREATABLE = 'POST';
	const EDITABLE = array( 'POST', 'PUT', 'PATCH' );
}

class WP_REST_Response {
	public $data;
	public $status;
	public $headers = array();

	public function __construct( $data = null, $status = 200 ) {
		$this->data = $data;
		$this->status = $status;
	}

	public function header( $name, $value ) { $this->headers[ $name ] = $value; }
}

class WP_REST_Request implements ArrayAccess {
	private $route;
	private $json = array();

	public function __construct( $route, $json = array() ) { $this->route = $route; $this->json = $json; }
	public function get_route() { return $this->route; }
	public function get_json_params() { return $this->json; }
	public function offsetExists( $offset ) { return 'id' === $offset; }
	public function offsetGet( $offset ) { return 'id' === $offset ? 1 : null; }
	public function offsetSet( $offset, $value ) {}
	public function offsetUnset( $offset ) {}
}

class GFVW_Test_User {
	public $ID = 20;
	public function exists() { return true; }
}

$GLOBALS['gfvw_registered_routes'] = array();
$GLOBALS['gfvw_chat_current_user'] = new GFVW_Test_User();

function register_rest_route( $namespace, $route, $args ) {
	$GLOBALS['gfvw_registered_routes'][] = array( 'namespace' => $namespace, 'route' => $route, 'args' => $args );
	return true;
}

function wp_get_current_user() {
	return $GLOBALS['gfvw_chat_current_user'];
}

require_once __DIR__ . '/../includes/class-gfvw-response-normalizer.php';
require_once __DIR__ . '/../includes/class-gfvw-rest-controller.php';

class GFVW_Test_Route_Chat_Service {
	public function authorize_conversation_access( $conversation_id, $user_id ) { return array( 'conversation' => array( 'id' => 1 ) ); }
	public function send_conversation_message( $conversation_id, $user_id, $text, $nonce = null ) { return array( 'id' => 1, 'body' => $text, 'is_mine' => true, 'attachment_count' => 0, 'created_at' => null ); }
}

$assertions = 0;
$assert = static function ( $condition, $message ) use ( &$assertions ) {
	$assertions++;
	if ( ! $condition ) {
		fwrite( STDERR, "FAIL: {$message}\n" );
		exit( 1 );
	}
};

\GFVW\GFVW_REST_Controller::register_routes();
$routes = $GLOBALS['gfvw_registered_routes'];
$chat = array_values( array_filter( $routes, static function ( $entry ) {
		return 0 === strpos( $entry['route'], '/account/chat' ) || false !== strpos( $entry['route'], '/account/orders/(?P<id>[0-9]+)/chat' );
} ) );

$assert( 5 === count( $chat ), 'exactly five chat route registrations exist' );
$expected = array(
	'/account/orders/(?P<id>[0-9]+)/chat' => array( 'POST' ),
	'/account/chats' => array( 'GET' ),
	'/account/chats/(?P<id>[0-9]+)/messages' => array( 'GET', 'POST' ),
	'/account/chats/(?P<id>[0-9]+)/read' => array( 'POST' ),
);
$actual = array();
foreach ( $chat as $entry ) {
	$actual[ $entry['route'] ][] = $entry['args']['methods'];
	$assert( isset( $entry['args']['permission_callback'] ) && is_callable( $entry['args']['permission_callback'] ), 'chat permission callback is present' );
}
$assert( array_keys( $expected ) === array_keys( $actual ), 'chat route paths are exact' );
$assert( array( 'POST' ) === $actual['/account/orders/(?P<id>[0-9]+)/chat'], 'open route is POST only' );
$assert( array( 'GET' ) === $actual['/account/chats'], 'conversation list is GET only' );
$assert( in_array( 'GET', $actual['/account/chats/(?P<id>[0-9]+)/messages'], true ) && in_array( 'POST', $actual['/account/chats/(?P<id>[0-9]+)/messages'], true ), 'message route has GET and POST' );
$assert( array( 'POST' ) === $actual['/account/chats/(?P<id>[0-9]+)/read'], 'read route is POST only' );

$existing = array(
	'/vendor/orders' => 'GET',
	'/account/orders' => 'GET',
	'/account/orders/(?P<id>[0-9]+)' => 'GET',
	'/vendor/products' => 'GET',
	'/vendor/products/(?P<id>[0-9]+)/availability' => 'POST',
	'/vendor/orders/(?P<id>[0-9]+)/transition' => 'POST',
);
foreach ( $existing as $route => $method ) {
	$matches = array_values( array_filter( $routes, static function ( $entry ) use ( $route ) { return $entry['route'] === $route; } ) );
	$assert( 1 === count( $matches ) && $method === $matches[0]['args']['methods'], "existing route {$route} is unchanged" );
}

$request = new WP_REST_Request( '/galleryflora/v1/account/chats/1/messages' );
$response = new WP_REST_Response( array( 'items' => array() ), 200 );
$response = \GFVW\GFVW_REST_Controller::add_private_headers( $response, null, $request );
$assert( 'private, no-store' === $response->headers['Cache-Control'], 'chat success responses are private and uncached' );
$error_request = new WP_REST_Request( '/galleryflora/v1/account/chats/1/read' );
$error_response = new WP_REST_Response( array( 'code' => 'gfvw_auth_required' ), 401 );
$error_response = \GFVW\GFVW_REST_Controller::add_private_headers( $error_response, null, $error_request );
$assert( 'private, no-store' === $error_response->headers['Cache-Control'], 'chat error responses are private and uncached' );

$chat_service_property = new ReflectionProperty( '\GFVW\GFVW_REST_Controller', 'chat_service' );
$chat_service_property->setAccessible( true );
$chat_service_property->setValue( null, new GFVW_Test_Route_Chat_Service() );
$unsupported = \GFVW\GFVW_REST_Controller::send_chat_message( new WP_REST_Request( '/galleryflora/v1/account/chats/1/messages', array( 'attachments' => array() ) ) );
$assert( is_wp_error( $unsupported ) && 'gfvw_attachments_not_supported' === $unsupported->get_error_code(), 'attachment fields are rejected explicitly' );
$GLOBALS['gfvw_chat_current_user'] = null;
$permission = \GFVW\GFVW_REST_Controller::chat_permission( new WP_REST_Request( '/galleryflora/v1/account/chats' ) );
$assert( is_wp_error( $permission ) && 'gfvw_auth_required' === $permission->get_error_code(), 'unauthenticated chat access is rejected with 401' );

echo "GFVW_CHAT_ROUTE_TESTS_PASSED assertions={$assertions}\n";
