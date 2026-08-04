<?php

/**
 * Deterministic chat service and repository-contract checks. No WordPress
 * installation, HTTP request or live database is used.
 */

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/' );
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
function get_userdata( $user_id ) {
	if ( 99 === (int) $user_id ) {
		return (object) array( 'roles' => array( 'administrator' ), 'display_name' => 'Admin' );
	}
	$names = array( 20 => 'Buyer', 30 => 'TEST', 31 => 'Other seller' );
	return (object) array( 'roles' => array( 30 === (int) $user_id || 31 === (int) $user_id ? 'seller' : 'customer' ), 'display_name' => $names[ (int) $user_id ] ?? 'GalleryFlora user' );
}

class WP_REST_Request implements ArrayAccess {
	private $id;
	private $json;

	public function __construct( $id, $json ) { $this->id = $id; $this->json = $json; }
	public function get_json_params() { return $this->json; }
	public function offsetExists( $offset ) { return 'id' === $offset; }
	public function offsetGet( $offset ) { return 'id' === $offset ? $this->id : null; }
	public function offsetSet( $offset, $value ) {}
	public function offsetUnset( $offset ) {}
}

function wp_get_current_user() { return (object) array( 'ID' => 20 ); }

require_once __DIR__ . '/../includes/class-gfvw-response-normalizer.php';
require_once __DIR__ . '/../includes/class-gfvw-chat-service.php';

class GFVW_Test_Chat_Order {
	private $id;
	private $customer_id;

	public function __construct( $id, $customer_id ) { $this->id = $id; $this->customer_id = $customer_id; }
	public function get_id() { return $this->id; }
	public function get_customer_id() { return $this->customer_id; }
	public function get_order_number() { return (string) $this->id; }
	public function get_status() { return 'on-hold'; }
}

class GFVW_Test_Chat_Order_Service {
	public $orders = array();

	public function __construct() {
		$this->orders = array(
			100 => new GFVW_Test_Chat_Order( 100, 20 ),
			101 => new GFVW_Test_Chat_Order( 101, 0 ),
			200 => new GFVW_Test_Chat_Order( 200, 20 ),
			300 => new GFVW_Test_Chat_Order( 300, 20 ),
		);
	}

	public function resolve_chat_order( $order_id ) {
		if ( ! isset( $this->orders[ (int) $order_id ] ) || 102 === (int) $order_id ) {
			return new WP_Error( 'gfvw_chat_not_found', 'Chat conversation was not found.', array( 'status' => 404 ) );
		}
		return array( 'order' => $this->orders[ (int) $order_id ], 'vendor_id' => 30, 'classification' => 'single_vendor_order' );
	}
}

class GFVW_Test_Chat_Message_Repository {
	public $schema = true;
	public $conversations = array();
	public $messages = array();
	public $reads = array();
	public $insert_count = 0;
	private $next_conversation_id = 1;
	private $next_message_id = 1;

	public function schema_ready() { return $this->schema; }

	public function find_conversation( $order_id ) {
		foreach ( $this->conversations as $conversation ) {
			if ( (int) $conversation['order_id'] === (int) $order_id ) {
				return $conversation;
			}
		}
		return null;
	}

	public function create_conversation( $order_id, $buyer_user_id, $vendor_user_id ) {
		$existing = $this->find_conversation( $order_id );
		if ( is_array( $existing ) ) {
			return $existing;
		}
		$id = $this->next_conversation_id++;
		$this->conversations[ $id ] = array( 'id' => $id, 'order_id' => (int) $order_id, 'buyer_user_id' => (int) $buyer_user_id, 'vendor_user_id' => (int) $vendor_user_id, 'last_message_id' => 0, 'last_message_at' => null, 'status' => 'open', 'updated_at' => null );
		return $this->conversations[ $id ];
	}

	public function find_conversation_by_id( $conversation_id ) { return $this->conversations[ (int) $conversation_id ] ?? null; }

	public function participants_match( $conversation, $order_id, $buyer_user_id, $vendor_user_id ) {
		return is_array( $conversation ) && (int) $conversation['order_id'] === (int) $order_id && (int) $conversation['buyer_user_id'] === (int) $buyer_user_id && (int) $conversation['vendor_user_id'] === (int) $vendor_user_id;
	}

	public function list_conversations( $participant_id, $page = 1, $per_page = 20 ) {
		$items = array();
		foreach ( $this->conversations as $conversation ) {
			if ( (int) $participant_id === (int) $conversation['buyer_user_id'] || (int) $participant_id === (int) $conversation['vendor_user_id'] ) {
				$items[] = $conversation;
			}
		}
		return array( 'items' => array_slice( $items, ( (int) $page - 1 ) * (int) $per_page, (int) $per_page ), 'total' => count( $items ) );
	}

	public function find_latest_message( $conversation_id ) {
		$items = array_values( array_filter( $this->messages, static function ( $message ) use ( $conversation_id ) { return (int) $message['conversation_id'] === (int) $conversation_id; } ) );
		usort( $items, static function ( $left, $right ) { return (int) $right['id'] <=> (int) $left['id']; } );
		return $items[0] ?? null;
	}

	public function insert_text_message( $conversation_id, $sender_user_id, $body, $client_nonce = null ) {
		$conversation = $this->find_conversation_by_id( $conversation_id );
		if ( ! is_array( $conversation ) || ! in_array( (int) $sender_user_id, array( (int) $conversation['buyer_user_id'], (int) $conversation['vendor_user_id'] ), true ) ) {
			return new WP_Error( 'gfvw_chat_not_found', 'Chat conversation was not found.', array( 'status' => 404 ) );
		}
		$body = is_string( $body ) ? trim( strip_tags( $body ) ) : '';
		if ( '' === $body ) {
			return new WP_Error( 'gfvw_invalid_message', 'A text message is required.', array( 'status' => 400 ) );
		}
		if ( strlen( $body ) > 4000 ) {
			return new WP_Error( 'gfvw_message_too_long', 'The message is too long.', array( 'status' => 400 ) );
		}
		$client_nonce = is_string( $client_nonce ) ? trim( $client_nonce ) : '';
		if ( strlen( $client_nonce ) > 64 ) {
			return new WP_Error( 'gfvw_invalid_message', 'The message is invalid.', array( 'status' => 400 ) );
		}
		foreach ( $this->messages as $message ) {
			if ( '' !== $client_nonce && (int) $message['conversation_id'] === (int) $conversation_id && (int) $message['sender_user_id'] === (int) $sender_user_id && $message['client_nonce'] === $client_nonce ) {
				return $message;
			}
		}
		$recent = 0;
		foreach ( $this->messages as $message ) {
			if ( (int) $message['conversation_id'] === (int) $conversation_id && (int) $message['sender_user_id'] === (int) $sender_user_id ) {
				$recent++;
			}
		}
		if ( $recent >= 20 ) {
			return new WP_Error( 'gfvw_chat_rate_limited', 'Message sending is temporarily limited.', array( 'status' => 429 ) );
		}
		$id = $this->next_message_id++;
		$message = array( 'id' => $id, 'conversation_id' => (int) $conversation_id, 'sender_user_id' => (int) $sender_user_id, 'body' => $body, 'attachment_count' => 0, 'client_nonce' => $client_nonce, 'created_at' => '2026-08-04 00:00:00' );
		$this->messages[ $id ] = $message;
		$this->conversations[ (int) $conversation_id ]['last_message_id'] = $id;
		$this->conversations[ (int) $conversation_id ]['last_message_at'] = $message['created_at'];
		$this->conversations[ (int) $conversation_id ]['updated_at'] = $message['created_at'];
		$this->insert_count++;
		return $message;
	}

	public function fetch_messages( $conversation_id, $before_id = 0, $limit = 50 ) {
		$items = array_values( array_filter( $this->messages, static function ( $message ) use ( $conversation_id, $before_id ) { return (int) $message['conversation_id'] === (int) $conversation_id && ( ! $before_id || (int) $message['id'] < (int) $before_id ); } ) );
		usort( $items, static function ( $left, $right ) { return (int) $left['id'] <=> (int) $right['id']; } );
		$has_more = count( $items ) > (int) $limit;
		if ( $has_more ) { $items = array_slice( $items, 0, (int) $limit ); }
		return array( 'items' => $items, 'has_more' => $has_more, 'next_before_id' => $items ? (int) $items[0]['id'] : null );
	}

	public function get_participant_read_cursor( $conversation_id, $user_id ) { return $this->reads[ (int) $conversation_id . ':' . (int) $user_id ] ?? 0; }

	public function advance_read_cursor( $conversation_id, $user_id, $last_read_message_id ) {
		if ( ! is_numeric( $last_read_message_id ) || (int) $last_read_message_id < 0 ) {
			return new WP_Error( 'gfvw_invalid_message', 'The read cursor is invalid.', array( 'status' => 400 ) );
		}
		if ( (int) $last_read_message_id > 0 && isset( $this->messages[ (int) $last_read_message_id ] ) && (int) $this->messages[ (int) $last_read_message_id ]['conversation_id'] !== (int) $conversation_id ) {
			return new WP_Error( 'gfvw_invalid_message', 'The read cursor is invalid.', array( 'status' => 400 ) );
		}
		$latest = 0;
		foreach ( $this->messages as $message ) { if ( (int) $message['conversation_id'] === (int) $conversation_id ) { $latest = max( $latest, (int) $message['id'] ); } }
		$cursor = min( (int) $last_read_message_id, $latest );
		$key = (int) $conversation_id . ':' . (int) $user_id;
		$this->reads[ $key ] = max( (int) ( $this->reads[ $key ] ?? 0 ), $cursor );
		return $this->reads[ $key ];
	}

	public function unread_count( $conversation_id, $user_id ) {
		$cursor = (int) $this->get_participant_read_cursor( $conversation_id, $user_id );
		$count = 0;
		foreach ( $this->messages as $message ) { if ( (int) $message['conversation_id'] === (int) $conversation_id && (int) $message['id'] > $cursor && (int) $message['sender_user_id'] !== (int) $user_id ) { $count++; } }
		return $count;
	}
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
$service = new \GFVW\GFVW_Chat_Service( new GFVW_Test_Chat_Message_Repository(), new GFVW_Test_Chat_Order_Service() );
$repository = ( new ReflectionObject( $service ) )->getProperty( 'repository' );
$repository->setAccessible( true );
$repository = $repository->getValue( $service );

$opened = $service->open_conversation( 100, 20 );
$assert( is_array( $opened ) && 'vendor' === $opened['counterpart']['role'], 'buyer opens supported order conversation' );
$vendor_open = $service->open_conversation( 100, 30 );
$assert( is_array( $vendor_open ) && $opened['id'] === $vendor_open['id'], 'vendor opens the same conversation' );
$repeat = $service->open_conversation( 100, 20 );
$assert( is_array( $repeat ) && $opened['id'] === $repeat['id'], 'repeated open is idempotent' );
$list = $service->list_conversations( 20, 1, 20 );
$assert( is_array( $list ) && 1 === count( $list['items'] ) && ! isset( $list['items'][0]['buyer_user_id'] ), 'conversation list is participant scoped and normalized' );
$assert( 'gfvw_chat_not_found' === $code( $service->open_conversation( 100, 21 ) ), 'foreign user is not found' );
$assert( 'gfvw_chat_not_found' === $code( $service->open_conversation( 100, 99 ) ), 'administrator is not found' );
$assert( 'gfvw_chat_not_found' === $code( $service->open_conversation( 101, 20 ) ), 'guest order is not found' );
$assert( 'gfvw_chat_not_found' === $code( $service->open_conversation( 102, 20 ) ), 'unsupported parent order is not found' );

$repository->conversations[1]['vendor_user_id'] = 31;
$assert( 'gfvw_chat_not_found' === $code( $service->fetch_conversation_messages( 1, 20 ) ), 'stored participant mismatch is not found' );
$repository->conversations[1]['vendor_user_id'] = 30;

$sent = $service->send_conversation_message( 1, 20, 'Hello <b>flowers</b>' );
$assert( is_array( $sent ) && 'Hello flowers' === $sent['body'] && true === $sent['is_mine'], 'valid buyer text is normalized' );
$assert( 0 === $sent['attachment_count'] && ! isset( $sent['sender_user_id'] ), 'message response has no sender ID and no attachments' );
$vendor_sent = $service->send_conversation_message( 1, 30, 'Vendor reply' );
$assert( is_array( $vendor_sent ) && true === $vendor_sent['is_mine'], 'valid vendor text is accepted' );
$insert_before_rejections = $repository->insert_count;
$state_before_rejections = serialize( $repository->conversations[1] );
$assert( 'gfvw_invalid_message' === $code( $service->send_conversation_message( 1, 20, '' ) ), 'empty text is rejected' );
$assert( 'gfvw_invalid_message' === $code( $service->send_conversation_message( 1, 20, '   ' ) ), 'whitespace text is rejected' );
$assert( 'gfvw_chat_not_found' === $code( $service->send_conversation_message( 1, 21, '' ) ), 'foreign access fails before body validation' );
$assert( $insert_before_rejections === $repository->insert_count && $state_before_rejections === serialize( $repository->conversations[1] ), 'rejected text has no repository side effects' );
$assert( is_array( $service->send_conversation_message( 1, 20, str_repeat( 'x', 4000 ) ) ), '4000 characters are accepted' );
$assert( 'gfvw_message_too_long' === $code( $service->send_conversation_message( 1, 20, str_repeat( 'x', 4001 ) ) ), '4001 characters are rejected' );

$nonce_message = $service->send_conversation_message( 1, 20, 'nonce body', 'same-nonce' );
$count_after_nonce = $repository->insert_count;
$nonce_retry = $service->send_conversation_message( 1, 20, 'different body', 'same-nonce' );
$assert( is_array( $nonce_retry ) && $nonce_message['id'] === $nonce_retry['id'] && $count_after_nonce === $repository->insert_count, 'same sender nonce is idempotent' );
$other_sender_nonce = $service->send_conversation_message( 1, 30, 'same nonce by vendor', 'same-nonce' );
$assert( is_array( $other_sender_nonce ) && $other_sender_nonce['id'] !== $nonce_message['id'], 'nonce is scoped to sender and conversation' );
$other_conversation = $service->open_conversation( 300, 20 );
$other_conversation_id = is_array( $other_conversation ) ? (int) $other_conversation['id'] : 0;
$other_conversation_nonce = $service->send_conversation_message( $other_conversation_id, 20, 'same nonce elsewhere', 'same-nonce' );
$assert( is_array( $other_conversation_nonce ) && $other_conversation_nonce['id'] !== $nonce_message['id'], 'nonce is scoped to conversation' );
$vendor_unread = $service->send_conversation_message( $other_conversation_id, 30, 'vendor unread' );
$page_latest = $other_conversation_nonce;
for ( $index = 1; $index <= 4; $index++ ) { $page_latest = $service->send_conversation_message( $other_conversation_id, 20, 'page ' . $index ); }

$rate_open = $service->open_conversation( 200, 20 );
$rate_repository = $repository;
$first_rate = $service->send_conversation_message( $rate_open['id'], 20, 'rate nonce', 'rate-nonce' );
for ( $index = 1; $index < 20; $index++ ) { $service->send_conversation_message( $rate_open['id'], 20, 'rate ' . $index ); }
$rate_state = serialize( $rate_repository->conversations[ $rate_open['id'] ] );
$assert( is_array( $service->send_conversation_message( $rate_open['id'], 20, 'rate nonce retry', 'rate-nonce' ) ) && $first_rate['id'] === $service->send_conversation_message( $rate_open['id'], 20, 'rate nonce retry', 'rate-nonce' )['id'], 'idempotent retry bypasses rate limit' );
$assert( 'gfvw_chat_rate_limited' === $code( $service->send_conversation_message( $rate_open['id'], 20, 'rate overflow' ) ), '21st new message is rate limited' );
$assert( $rate_state === serialize( $rate_repository->conversations[ $rate_open['id'] ] ), 'rate-limited message has no state mutation' );

$page = $service->fetch_conversation_messages( $other_conversation_id, 20, $page_latest['id'] + 1, 2 );
$assert( is_array( $page ) && true === $page['has_more'] && count( $page['items'] ) === 2, 'cursor pagination returns an older page' );
$assert( $page['items'][0]['id'] < $page['items'][1]['id'] && null !== $page['next_before_id'], 'messages are oldest to newest with cursor' );
$assert( false === strpos( json_encode( $page ), 'rate nonce' ), 'messages from another conversation do not leak' );
$assert( 0 === $repository->get_participant_read_cursor( 300, 20 ), 'read cursor starts at zero' );
$service->fetch_conversation_messages( $other_conversation_id, 20, 0, 50 );
$assert( 0 === $repository->get_participant_read_cursor( $other_conversation_id, 20 ), 'listing messages does not mark them read' );
$unread_before = $repository->unread_count( $other_conversation_id, 20 );
$assert( $unread_before >= 1, 'unread count includes the other participant' );
$read = $service->mark_conversation_read( $other_conversation_id, 20, $other_conversation_nonce['id'] );
$assert( is_array( $read ) && $read['last_read_message_id'] === $other_conversation_nonce['id'], 'read cursor advances' );
$backwards = $service->mark_conversation_read( $other_conversation_id, 20, 1 );
$assert( $backwards['last_read_message_id'] === $read['last_read_message_id'], 'read cursor never moves backwards' );
$clamped = $service->mark_conversation_read( $other_conversation_id, 20, 999999 );
$assert( $clamped['last_read_message_id'] >= $read['last_read_message_id'], 'read cursor clamps beyond latest' );
$assert( 0 === $clamped['unread_count'], 'own messages are not unread after read cursor advances' );
$assert( 'gfvw_invalid_message' === $code( $service->mark_conversation_read( $other_conversation_id, 20, $first_rate['id'] ) ), 'read cursor rejects another conversation message' );

$privacy = json_encode( $opened ) . json_encode( $sent );
foreach ( array( 'email', 'phone', 'billing', 'shipping', 'buyer_user_id', 'vendor_user_id', 'sender_user_id', 'customer_id', 'metadata', 'internal_notes', 'SQL' ) as $private_key ) {
	$assert( false === stripos( $privacy, $private_key ), "privacy excludes {$private_key}" );
}

echo "GFVW_CHAT_MESSAGE_TESTS_PASSED assertions={$assertions}\n";
