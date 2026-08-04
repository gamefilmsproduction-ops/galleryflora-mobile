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
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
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

	public function find_latest_message( $conversation_id ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) ) {
			return null;
		}
		$row = $this->wpdb->get_row(
			$this->wpdb->prepare(
				"SELECT id,conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at FROM {$this->tables['messages']} WHERE conversation_id=%d ORDER BY id DESC LIMIT 1",
				(int) $conversation_id
			),
			ARRAY_A
		);
		if ( false === $row ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		return is_array( $row ) ? $this->normalize_message( $row ) : null;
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
		$started = $this->wpdb->query( 'START TRANSACTION' );
		if ( false === $started ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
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
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$this->wpdb->query( 'COMMIT' );
		$created = $this->find_conversation( $order_id );
		if ( ! is_array( $created ) || ! $this->participants_match( $created, $order_id, $buyer_user_id, $vendor_user_id ) ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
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
		return false === $rows ? $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 ) : ( is_array( $rows ) ? array_map( 'intval', $rows ) : array() );
	}

	public function list_conversations( $participant_id, $page = 1, $per_page = 20 ) {
		if ( ! $this->ready() || ! $this->positive_id( $participant_id ) ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$page = max( 1, (int) $page );
		$per_page = max( 1, min( 50, (int) $per_page ) );
		$count = $this->wpdb->get_var(
			$this->wpdb->prepare(
				"SELECT COUNT(*) FROM {$this->tables['conversations']} WHERE buyer_user_id=%d OR vendor_user_id=%d",
				(int) $participant_id,
				(int) $participant_id
			)
		);
		if ( false === $count ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$offset = ( $page - 1 ) * $per_page;
		$rows = $this->wpdb->get_results(
			$this->wpdb->prepare(
				"SELECT id,order_id,buyer_user_id,vendor_user_id,last_message_id,last_message_at,status,created_at,updated_at FROM {$this->tables['conversations']} WHERE buyer_user_id=%d OR vendor_user_id=%d ORDER BY updated_at DESC,id DESC LIMIT %d OFFSET %d",
				(int) $participant_id,
				(int) $participant_id,
				$per_page,
				$offset
			),
			ARRAY_A
		);
		if ( ! is_array( $rows ) ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$items = array();
		foreach ( $rows as $row ) {
			$items[] = $this->normalize_conversation( $row );
		}
		return array( 'items' => $items, 'total' => max( 0, (int) $count ) );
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
			return $this->error( 'gfvw_invalid_message', 'A text message is required.', 400 );
		}
		if ( $this->text_length( $body ) > 4000 ) {
			return $this->error( 'gfvw_message_too_long', 'The message is too long.', 400 );
		}
		$client_nonce = is_string( $client_nonce ) ? trim( $client_nonce ) : '';
		if ( $this->text_length( $client_nonce ) > 64 ) {
			return $this->error( 'gfvw_invalid_message', 'The message is invalid.', 400 );
		}
		$started = $this->wpdb->query( 'START TRANSACTION' );
		if ( false === $started ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$locked = $this->wpdb->get_row(
			$this->wpdb->prepare( "SELECT id FROM {$this->tables['conversations']} WHERE id=%d FOR UPDATE", (int) $conversation_id ),
			ARRAY_A
		);
		if ( ! is_array( $locked ) ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		if ( '' !== $client_nonce ) {
			$existing = $this->wpdb->get_row(
				$this->wpdb->prepare(
					"SELECT id,conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at FROM {$this->tables['messages']} WHERE conversation_id=%d AND sender_user_id=%d AND client_nonce=%s LIMIT 1",
					(int) $conversation_id,
					(int) $sender_user_id,
					$client_nonce
				),
				ARRAY_A
			);
			if ( is_array( $existing ) ) {
				$this->wpdb->query( 'COMMIT' );
				return $this->normalize_message( $existing );
			}
		}
		$now = gmdate( 'Y-m-d H:i:s' );
		$since = gmdate( 'Y-m-d H:i:s', time() - 60 );
		$recent = $this->wpdb->get_var(
			$this->wpdb->prepare(
				"SELECT COUNT(*) FROM {$this->tables['messages']} WHERE conversation_id=%d AND sender_user_id=%d AND created_at>=%s",
				(int) $conversation_id,
				(int) $sender_user_id,
				$since
			)
		);
		if ( false === $recent ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		if ( (int) $recent >= 20 ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_chat_rate_limited', 'Message sending is temporarily limited.', 429 );
		}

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
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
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
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$this->wpdb->query( 'COMMIT' );
		$message = $this->get_message( $message_id );
		return is_array( $message ) ? $message : $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
	}

	public function find_message_by_nonce( $conversation_id, $sender_user_id, $client_nonce ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) || ! $this->positive_id( $sender_user_id ) || ! is_string( $client_nonce ) || '' === $client_nonce ) {
			return null;
		}
		$row = $this->wpdb->get_row(
			$this->wpdb->prepare(
				"SELECT id,conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at FROM {$this->tables['messages']} WHERE conversation_id=%d AND sender_user_id=%d AND client_nonce=%s LIMIT 1",
				(int) $conversation_id,
				(int) $sender_user_id,
				$client_nonce
			),
			ARRAY_A
		);
		if ( false === $row ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		return is_array( $row ) ? $this->normalize_message( $row ) : null;
	}

	public function find_message_with_attachments( $message_id ) {
		if ( ! $this->ready() || ! $this->positive_id( $message_id ) ) {
			return null;
		}
		$row = $this->wpdb->get_row(
			$this->wpdb->prepare(
				"SELECT id,conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at FROM {$this->tables['messages']} WHERE id=%d LIMIT 1",
				(int) $message_id
			),
			ARRAY_A
		);
		if ( false === $row || ! is_array( $row ) ) {
			return null;
		}
		$message = $this->normalize_message( $row );
		$attachments = $this->wpdb->get_results(
			$this->wpdb->prepare(
				"SELECT id,message_id,storage_key,mime_type,byte_size,checksum_sha256,width,height,created_at FROM {$this->tables['attachments']} WHERE message_id=%d ORDER BY id ASC",
				(int) $message_id
			),
			ARRAY_A
		);
		if ( ! is_array( $attachments ) ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$message['attachments'] = $attachments;
		return $message;
	}

	public function find_attachment_for_user( $conversation_id, $attachment_id, $user_id ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) || ! $this->positive_id( $attachment_id ) || ! $this->positive_id( $user_id ) ) {
			return null;
		}
		$row = $this->wpdb->get_row(
			$this->wpdb->prepare(
				"SELECT a.id,a.message_id,a.storage_key,a.mime_type,a.byte_size,a.checksum_sha256,a.width,a.height,a.created_at,m.conversation_id,m.sender_user_id,c.buyer_user_id,c.vendor_user_id FROM {$this->tables['attachments']} a INNER JOIN {$this->tables['messages']} m ON m.id=a.message_id INNER JOIN {$this->tables['conversations']} c ON c.id=m.conversation_id WHERE a.id=%d AND m.conversation_id=%d AND (c.buyer_user_id=%d OR c.vendor_user_id=%d) LIMIT 1",
				(int) $attachment_id,
				(int) $conversation_id,
				(int) $user_id,
				(int) $user_id
			),
			ARRAY_A
		);
		if ( false === $row ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		return is_array( $row ) ? $row : null;
	}

	public function count_recent_image_messages( $conversation_id, $sender_user_id, $since ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) || ! $this->positive_id( $sender_user_id ) || ! is_string( $since ) ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$count = $this->wpdb->get_var(
			$this->wpdb->prepare(
				"SELECT COUNT(*) FROM {$this->tables['messages']} WHERE conversation_id=%d AND sender_user_id=%d AND attachment_count=1 AND created_at>=%s",
				(int) $conversation_id,
				(int) $sender_user_id,
				$since
			)
		);
		return false === $count ? $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 ) : max( 0, (int) $count );
	}

	public function insert_image_message( $conversation_id, $sender_user_id, $body, $client_nonce, $attachment ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) || ! $this->positive_id( $sender_user_id ) || ! is_string( $client_nonce ) || '' === $client_nonce || ! is_array( $attachment ) ) {
			return $this->error( 'gfvw_invalid_message', 'The image message is invalid.', 400 );
		}
		$started = $this->wpdb->query( 'START TRANSACTION' );
		if ( false === $started ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$locked = $this->wpdb->get_row(
			$this->wpdb->prepare( "SELECT id,buyer_user_id,vendor_user_id FROM {$this->tables['conversations']} WHERE id=%d FOR UPDATE", (int) $conversation_id ),
			ARRAY_A
		);
		if ( ! is_array( $locked ) || ! in_array( (int) $sender_user_id, array( (int) $locked['buyer_user_id'], (int) $locked['vendor_user_id'] ), true ) ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
		}
		$existing = $this->wpdb->get_row(
			$this->wpdb->prepare( "SELECT id,conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at FROM {$this->tables['messages']} WHERE conversation_id=%d AND sender_user_id=%d AND client_nonce=%s LIMIT 1", (int) $conversation_id, (int) $sender_user_id, $client_nonce ),
			ARRAY_A
		);
		if ( is_array( $existing ) ) {
			if ( 1 !== (int) $existing['attachment_count'] ) {
				$this->wpdb->query( 'ROLLBACK' );
				return $this->error( 'gfvw_nonce_conflict', 'The message nonce is already in use.', 409 );
			}
			$this->wpdb->query( 'COMMIT' );
			$existing_message = $this->find_message_with_attachments( (int) $existing['id'] );
			if ( ! is_array( $existing_message ) || 1 !== count( $existing_message['attachments'] ) ) {
				return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
			}
			$existing_message['_idempotent'] = true;
			return $existing_message;
		}
		$recent = $this->count_recent_image_messages( $conversation_id, $sender_user_id, gmdate( 'Y-m-d H:i:s', time() - 60 ) );
		if ( is_wp_error( $recent ) || (int) $recent >= 5 ) {
			$this->wpdb->query( 'ROLLBACK' );
			return is_wp_error( $recent ) ? $recent : $this->error( 'gfvw_chat_rate_limited', 'Image sending is temporarily limited.', 429 );
		}
		$now = gmdate( 'Y-m-d H:i:s' );
		$inserted = $this->wpdb->query(
			$this->wpdb->prepare(
				"INSERT INTO {$this->tables['messages']} (conversation_id,sender_user_id,body,attachment_count,client_nonce,created_at) VALUES (%d,%d,%s,1,%s,%s)",
				(int) $conversation_id,
				(int) $sender_user_id,
				(string) $body,
				$client_nonce,
				$now
			)
		);
		$message_id = (int) ( $this->wpdb->insert_id ?? 0 );
		if ( false === $inserted || $message_id < 1 ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$width_sql = isset( $attachment['width'] ) && null !== $attachment['width'] ? '%d' : 'NULL';
		$height_sql = isset( $attachment['height'] ) && null !== $attachment['height'] ? '%d' : 'NULL';
		$sql = "INSERT INTO {$this->tables['attachments']} (message_id,storage_key,mime_type,byte_size,checksum_sha256,width,height,created_at) VALUES (%d,%s,%s,%d,%s,{$width_sql},{$height_sql},%s)";
		$args = array( $message_id, (string) $attachment['storage_key'], (string) $attachment['mime_type'], (int) $attachment['byte_size'], (string) $attachment['checksum_sha256'] );
		if ( '%d' === $width_sql ) {
			$args[] = (int) $attachment['width'];
		}
		if ( '%d' === $height_sql ) {
			$args[] = (int) $attachment['height'];
		}
		$args[] = $now;
		$attachment_inserted = $this->wpdb->query( call_user_func_array( array( $this->wpdb, 'prepare' ), array_merge( array( $sql ), $args ) ) );
		$attachment_id = (int) ( $this->wpdb->insert_id ?? 0 );
		if ( false === $attachment_inserted || $attachment_id < 1 ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$updated = $this->wpdb->query( $this->wpdb->prepare( "UPDATE {$this->tables['conversations']} SET last_message_id=%d,last_message_at=%s,updated_at=%s WHERE id=%d", $message_id, $now, $now, (int) $conversation_id ) );
		if ( false === $updated ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		if ( false === $this->wpdb->query( 'COMMIT' ) ) {
			$this->wpdb->query( 'ROLLBACK' );
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$message = $this->find_message_with_attachments( $message_id );
		return is_array( $message ) && 1 === count( $message['attachments'] ) ? $message : $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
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
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		$has_more = count( $rows ) > $limit;
		if ( $has_more ) {
			$rows = array_slice( $rows, 0, $limit );
		}
		$messages = array();
		foreach ( array_reverse( $rows ) as $row ) {
			$message = $this->normalize_message( $row );
			$attachments = $this->wpdb->get_results(
				$this->wpdb->prepare(
					"SELECT id,message_id,storage_key,mime_type,byte_size,checksum_sha256,width,height,created_at FROM {$this->tables['attachments']} WHERE message_id=%d ORDER BY id ASC",
					(int) $message['id']
				),
				ARRAY_A
			);
			if ( ! is_array( $attachments ) ) {
				return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
			}
			$message['attachments'] = $attachments;
			$messages[] = $message;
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
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
		}
		return is_numeric( $value ) ? max( 0, (int) $value ) : 0;
	}

	public function advance_read_cursor( $conversation_id, $user_id, $last_read_message_id ) {
		if ( ! $this->ready() || ! $this->positive_id( $conversation_id ) || ! $this->positive_id( $user_id ) || ! is_numeric( $last_read_message_id ) || (int) $last_read_message_id < 0 ) {
			return $this->error( 'gfvw_invalid_message', 'The read cursor is invalid.', 400 );
		}
		if ( $this->positive_id( $last_read_message_id ) ) {
			$message_conversation = $this->wpdb->get_var(
				$this->wpdb->prepare(
					"SELECT conversation_id FROM {$this->tables['messages']} WHERE id=%d LIMIT 1",
					(int) $last_read_message_id
				)
			);
			if ( false === $message_conversation ) {
				return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
			}
			if ( is_numeric( $message_conversation ) && (int) $message_conversation !== (int) $conversation_id ) {
				return $this->error( 'gfvw_invalid_message', 'The read cursor is invalid.', 400 );
			}
		}
		$latest = $this->wpdb->get_var( $this->wpdb->prepare( "SELECT MAX(id) FROM {$this->tables['messages']} WHERE conversation_id=%d", (int) $conversation_id ) );
		if ( false === $latest ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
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
		return false === $result ? $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 ) : $this->get_participant_read_cursor( $conversation_id, $user_id );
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
			return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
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
