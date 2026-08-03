<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

/**
 * Prepared-SQL repository for private order chat data.
 *
 * This class has no REST concerns and never logs message bodies, identities or
 * database payloads. Attachments are intentionally not handled in this phase.
 */
final class GFVW_Chat_Repository {
	private $wpdb;
	private $tables;

	public function __construct( $wpdb = null ) {
		if ( null === $wpdb ) {
			global $wpdb;
		}
		$this->wpdb = $wpdb;
		$this->tables = GFVW_Chat_Schema::table_names( $wpdb );
	}

	public function schema_ready() {
		return GFVW_Chat_Schema::is_ready();
	}

	public function find_conversation( $order_id ) {
		if ( ! $this->ready() || ! $this->positive_id( $order_id ) ) {
			return $this->error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		$row = $this->wpdb->get_row(
			$this->wpdb->prepare(
				"SELECT id,order_id,buyer_user_id,vendor_user_id,last_message_id,last_message_at,status,created_at,updated_at FROM {$this->tables['conversations']} WHERE order_id=%d LIMIT 1",
				(int) $order_id
			),
			ARRAY_A
		);
		if ( false === $row ) {
			return $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 );
		}
		return is_array( $row ) ? $this->normalize_conversation( $row ) : null;
	}

	public function find_conversation_by_id( $conversation_id ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) ) {
			return null;
		}
		$row = $this->wpdb->get_row(
			$this->wpdb->prepare(
				"SELECT id,order_id,buyer_user_id,vendor_user_id,last_message_id,last_message_at,status,created_at,updated_at FROM {$this->tables['conversations']} WHERE id=%d LIMIT 1",
				(int) $conversation_id
			),
			ARRAY_A
		);
		if ( false === $row || ! is_array( $row ) ) {
			return null;
		}
		return $this->normalize_conversation( $row );
	}

	public function create_conversation( $order_id, $buyer_user_id, $vendor_user_id ) {
		if ( ! $this->ready() || ! $this->positive_id( $order_id ) || ! $this->positive_id( $buyer_user_id ) || ! $this->positive_id( $vendor_user_id ) ) {
			return $this->error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		$existing = $this->find_conversation( $order_id );
		if ( is_wp_error( $existing ) ) {
			return $existing;
		}
		if ( is_array( $existing ) ) {
			return $this->participants_match( $existing, $order_id, $buyer_user_id, $vendor_user_id ) ? $existing : $this->error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}

		$now = gmdate( 'Y-m-d H:i:s' );
		$this->wpdb->query( 'START TRANSACTION' );
		$inserted = $this->wpdb->query(
			$this->wpdb->prepare(
				"INSERT IGNORE INTO {$this->tables['conversations']} (order_id,buyer_user_id,vendor_user_id,status,created_at,updated_at) VALUES (%d,%d,%d,'open',%s,%s)",
				(int) $order_id,
				(int) $buyer_user_id,
				(int) $vendor_user_id,
				$now,
				$now
			)
		);
		if ( false === $inserted ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 );
		}
		$this->wpdb->query( 'COMMIT' );
		$created = $this->find_conversation( $order_id );
		if ( ! is_array( $created ) || ! $this->participants_match( $created, $order_id, $buyer_user_id, $vendor_user_id ) ) {
			return $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 );
		}
		return $created;
	}

	public function participants_match( $conversation, $order_id, $buyer_user_id, $vendor_user_id ) {
		return is_array( $conversation )
			&& (int) ( $conversation['order_id'] ?? 0 ) === (int) $order_id
			&& (int) ( $conversation['buyer_user_id'] ?? 0 ) === (int) $buyer_user_id
			&& (int) ( $conversation['vendor_user_id'] ?? 0 ) === (int) $vendor_user_id;
	}

	public function list_conversation_ids( $participant_id, $before_id = 0, $limit = 50 ) {
		if ( ! $this->ready() || ! $this->positive_id( $participant_id ) ) {
			return array();
		}
		$limit = max( 1, min( 50, (int) $limit ) );
		if ( $this->positive_id( $before_id ) ) {
			$sql = "SELECT id FROM {$this->tables['conversations']} WHERE (buyer_user_id=%d OR vendor_user_id=%d) AND id<%d ORDER BY id DESC LIMIT %d";
			$query = $this->wpdb->prepare( $sql, (int) $participant_id, (int) $participant_id, (int) $before_id, $limit );
		} else {
			$sql = "SELECT id FROM {$this->tables['conversations']} WHERE buyer_user_id=%d OR vendor_user_id=%d ORDER BY id DESC LIMIT %d";
			$query = $this->wpdb->prepare( $sql, (int) $participant_id, (int) $participant_id, $limit );
		}
		$rows = $this->wpdb->get_col( $query );
		return false === $rows ? $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 ) : ( is_array( $rows ) ? array_map( 'intval', $rows ) : array() );
	}

	public function insert_text_message( $conversation_id, $sender_user_id, $body, $client_nonce = null ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) || ! $this->positive_id( $sender_user_id ) ) {
			return $this->error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		$conversation = $this->find_conversation_by_id( $conversation_id );
		if ( ! is_array( $conversation ) || ! in_array( (int) $sender_user_id, array( (int) $conversation['buyer_user_id'], (int) $conversation['vendor_user_id'] ), true ) ) {
			return $this->error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		$body = $this->plain_text( $body );
		if ( '' === $body ) {
			return $this->error( 'gfvw_invalid_message', 'A text message is required.', 422 );
		}
		if ( $this->text_length( $body ) > 4000 ) {
			return $this->error( 'gfvw_message_too_long', 'The message is too long.', 422 );
		}
		$client_nonce = is_string( $client_nonce ) ? trim( $client_nonce ) : '';
		if ( $this->text_length( $client_nonce ) > 64 ) {
			return $this->error( 'gfvw_invalid_message', 'The message is invalid.', 422 );
		}
		if ( '' !== $client_nonce ) {
			$existing = $this->wpdb->get_row(
				$this->wpdb->prepare(
					"SELECT id,conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at FROM {$this->tables['messages']} WHERE conversation_id=%d AND client_nonce=%s LIMIT 1",
					(int) $conversation_id,
					$client_nonce
				),
				ARRAY_A
			);
			if ( is_array( $existing ) ) {
				return $this->normalize_message( $existing );
			}
		}

		$now = gmdate( 'Y-m-d H:i:s' );
		$this->wpdb->query( 'START TRANSACTION' );
		$inserted = $this->wpdb->query(
			$this->wpdb->prepare(
				"INSERT INTO {$this->tables['messages']} (conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at) VALUES (%d,%d,%s,0,%s,%s)",
				(int) $conversation_id,
				(int) $sender_user_id,
				$body,
				'' !== $client_nonce ? $client_nonce : null,
				$now
			)
		);
		$message_id = (int) ( $this->wpdb->insert_id ?? 0 );
		if ( false === $inserted || $message_id < 1 ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 );
		}
		$updated = $this->wpdb->query(
			$this->wpdb->prepare(
				"UPDATE {$this->tables['conversations']} SET last_message_id=%d,last_message_at=%s,updated_at=%s WHERE id=%d",
				$message_id,
				$now,
				$now,
				(int) $conversation_id
			)
		);
		if ( false === $updated ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 );
		}
		$this->wpdb->query( 'COMMIT' );
		$message = $this->get_message( $message_id );
		return is_array( $message ) ? $message : $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 );
	}

	public function fetch_messages( $conversation_id, $before_id = 0, $limit = 50 ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) ) {
			return $this->error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		$limit = max( 1, min( 50, (int) $limit ) );
		$query_limit = min( 51, $limit + 1 );
		if ( $this->positive_id( $before_id ) ) {
			$query = $this->wpdb->prepare( "SELECT id,conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at FROM {$this->tables['messages']} WHERE conversation_id=%d AND id<%d ORDER BY id DESC LIMIT %d", (int) $conversation_id, (int) $before_id, $query_limit );
		} else {
			$query = $this->wpdb->prepare( "SELECT id,conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at FROM {$this->tables['messages']} WHERE conversation_id=%d ORDER BY id DESC LIMIT %d", (int) $conversation_id, $query_limit );
		}
		$rows = $this->wpdb->get_results( $query, ARRAY_A );
		if ( ! is_array( $rows ) ) {
			return $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 );
		}
		$has_more = count( $rows ) > $limit;
		if ( $has_more ) {
			$rows = array_slice( $rows, 0, $limit );
		}
		$messages = array();
		foreach ( array_reverse( $rows ) as $row ) {
			$messages[] = $this->normalize_message( $row );
		}
		return array(
			'items' => $messages,
			'has_more' => $has_more,
			'next_before_id' => $messages ? (int) $messages[0]['id'] : null,
		);
	}

	public function get_participant_read_cursor( $conversation_id, $user_id ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) || ! $this->positive_id( $user_id ) ) {
			return 0;
		}
		$value = $this->wpdb->get_var( $this->wpdb->prepare( "SELECT last_read_message_id FROM {$this->tables['reads']} WHERE conversation_id=%d AND user_id=%d LIMIT 1", (int) $conversation_id, (int) $user_id ) );
		if ( false === $value ) {
			return $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 );
		}
		return is_numeric( $value ) ? max( 0, (int) $value ) : 0;
	}

	public function advance_read_cursor( $conversation_id, $user_id, $last_read_message_id ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) || ! $this->positive_id( $user_id ) || ! is_numeric( $last_read_message_id ) || (int) $last_read_message_id < 0 ) {
			return $this->error( 'gfvw_invalid_message', 'The read cursor is invalid.', 422 );
		}
		$latest = $this->wpdb->get_var( $this->wpdb->prepare( "SELECT MAX(id) FROM {$this->tables['messages']} WHERE conversation_id=%d", (int) $conversation_id ) );
		if ( false === $latest ) {
			return $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 );
		}
		$last_read_message_id = min( (int) $last_read_message_id, is_numeric( $latest ) ? max( 0, (int) $latest ) : 0 );
		$now = gmdate( 'Y-m-d H:i:s' );
		$result = $this->wpdb->query(
			$this->wpdb->prepare(
				"INSERT INTO {$this->tables['reads']} (conversation_id,user_id,last_read_message_id,read_at) VALUES (%d,%d,%d,%s) ON DUPLICATE KEY UPDATE last_read_message_id=GREATEST(last_read_message_id,VALUES(last_read_message_id)),read_at=VALUES(read_at)",
				(int) $conversation_id,
				(int) $user_id,
				(int) $last_read_message_id,
				$now
			)
		);
		return false === $result ? $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 ) : $this->get_participant_read_cursor( $conversation_id, $user_id );
	}

	public function unread_count( $conversation_id, $user_id ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) || ! $this->positive_id( $user_id ) ) {
			return 0;
		}
		$cursor = $this->get_participant_read_cursor( $conversation_id, $user_id );
		if ( is_wp_error( $cursor ) ) {
			return $cursor;
		}
		$value = $this->wpdb->get_var( $this->wpdb->prepare( "SELECT COUNT(*) FROM {$this->tables['messages']} WHERE conversation_id=%d AND id>%d AND sender_user_id<>%d", (int) $conversation_id, $cursor, (int) $user_id ) );
		if ( false === $value ) {
			return $this->error( 'gfvw_internal_error', 'Chat data is unavailable.', 500 );
		}
		return is_numeric( $value ) ? max( 0, (int) $value ) : 0;
	}

	private function ready() {
		return is_object( $this->wpdb ) && 4 === count( $this->tables ) && $this->schema_ready();
	}

	private function positive_id( $value ) {
		return ( is_int( $value ) || ( is_string( $value ) && ctype_digit( $value ) ) ) && (int) $value > 0;
	}

	private function plain_text( $body ) {
		if ( ! is_string( $body ) ) {
			return '';
		}
		$body = function_exists( 'sanitize_textarea_field' ) ? sanitize_textarea_field( $body ) : trim( strip_tags( $body ) );
		return trim( (string) $body );
	}

	private function text_length( $value ) {
		return function_exists( 'mb_strlen' ) ? mb_strlen( $value, 'UTF-8' ) : strlen( $value );
	}

	private function get_message( $message_id ) {
		$row = $this->wpdb->get_row( $this->wpdb->prepare( "SELECT id,conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at FROM {$this->tables['messages']} WHERE id=%d LIMIT 1", (int) $message_id ), ARRAY_A );
		return is_array( $row ) ? $this->normalize_message( $row ) : null;
	}

	private function normalize_conversation( $row ) {
		return array(
			'id' => (int) ( $row['id'] ?? 0 ),
			'order_id' => (int) ( $row['order_id'] ?? 0 ),
			'buyer_user_id' => (int) ( $row['buyer_user_id'] ?? 0 ),
			'vendor_user_id' => (int) ( $row['vendor_user_id'] ?? 0 ),
			'last_message_id' => isset( $row['last_message_id'] ) ? (int) $row['last_message_id'] : 0,
			'last_message_at' => $row['last_message_at'] ?? null,
			'status' => isset( $row['status'] ) ? (string) $row['status'] : 'open',
			'created_at' => $row['created_at'] ?? null,
			'updated_at' => $row['updated_at'] ?? null,
		);
	}

	private function normalize_message( $row ) {
		return array(
			'id' => (int) ( $row['id'] ?? 0 ),
			'conversation_id' => (int) ( $row['conversation_id'] ?? 0 ),
			'sender_user_id' => (int) ( $row['sender_user_id'] ?? 0 ),
			'body' => isset( $row['body'] ) ? (string) $row['body'] : '',
			'attachment_count' => (int) ( $row['attachment_count'] ?? 0 ),
			'client_nonce' => isset( $row['client_nonce'] ) ? (string) $row['client_nonce'] : null,
			'created_at' => $row['created_at'] ?? null,
		);
	}

	private function error( $code, $message, $status ) {
		return GFVW_Response_Normalizer::error( $code, $message, $status );
	}
}
