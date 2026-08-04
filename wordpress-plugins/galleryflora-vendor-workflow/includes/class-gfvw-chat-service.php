<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

/**
 * Internal, order-scoped chat authorization and orchestration.
 *
 * The caller supplies only canonical IDs and the authenticated WordPress user
 * ID. Participant identities are always derived server-side.
 */
final class GFVW_Chat_Service {
	private $repository;
	private $order_service;
	private $attachment_service;

	public function __construct( $repository = null, $order_service = null, $attachment_service = null ) {
		$this->repository = is_object( $repository ) ? $repository : new GFVW_Chat_Repository();
		$this->order_service = is_object( $order_service ) ? $order_service : new GFVW_Order_Service();
		$this->attachment_service = is_object( $attachment_service ) ? $attachment_service : new GFVW_Chat_Attachment_Service();
	}

	/**
	 * @return \WP_Error|array{order_id:int,buyer_user_id:int,vendor_user_id:int,classification:string}
	 */
	public function resolve_order_participants( $order_id, $authenticated_user_id ) {
		if ( ! $this->positive_id( $authenticated_user_id ) ) {
			return $this->error( 'gfvw_auth_required', 'Authentication required.', 401 );
		}
		if ( ! $this->positive_id( $order_id ) ) {
			return $this->error( 'gfvw_invalid_order_id', 'Invalid order ID.', 400 );
		}
		if ( $this->is_administrator( $authenticated_user_id ) ) {
			return $this->not_found();
		}

		$resolved = $this->order_service->resolve_chat_order( (int) $order_id );
		if ( is_wp_error( $resolved ) || ! is_array( $resolved ) || ! isset( $resolved['order'], $resolved['vendor_id'], $resolved['classification'] ) ) {
			return $this->not_found();
		}
		$order = $resolved['order'];
		if ( ! is_object( $order ) || ! method_exists( $order, 'get_id' ) || ! method_exists( $order, 'get_customer_id' ) ) {
			return $this->not_found();
		}
		$canonical_order_id = absint( $order->get_id() );
		$buyer_user_id = absint( $order->get_customer_id() );
		$vendor_user_id = absint( $resolved['vendor_id'] );
		if ( $canonical_order_id !== (int) $order_id || $buyer_user_id < 1 || $vendor_user_id < 1 ) {
			return $this->not_found();
		}
		if ( (int) $authenticated_user_id !== $buyer_user_id && (int) $authenticated_user_id !== $vendor_user_id ) {
			return $this->not_found();
		}
		return array(
			'order_id' => $canonical_order_id,
			'buyer_user_id' => $buyer_user_id,
			'vendor_user_id' => $vendor_user_id,
			'classification' => (string) $resolved['classification'],
		);
	}

	public function get_or_create_authorized_conversation( $order_id, $authenticated_user_id ) {
		$participants = $this->resolve_order_participants( $order_id, $authenticated_user_id );
		if ( is_wp_error( $participants ) ) {
			return $participants;
		}
		if ( ! $this->repository->schema_ready() ) {
			return $this->unavailable();
		}
		$conversation = $this->repository->find_conversation( $participants['order_id'] );
		if ( is_wp_error( $conversation ) ) {
			return $this->map_repository_error( $conversation );
		}
		if ( is_array( $conversation ) ) {
			return $this->matches( $conversation, $participants ) ? $conversation : $this->not_found();
		}
		$created = $this->repository->create_conversation( $participants['order_id'], $participants['buyer_user_id'], $participants['vendor_user_id'] );
		return is_wp_error( $created ) ? $this->map_repository_error( $created ) : $created;
	}

	public function get_authorized_conversation( $order_id, $authenticated_user_id ) {
		$participants = $this->resolve_order_participants( $order_id, $authenticated_user_id );
		if ( is_wp_error( $participants ) ) {
			return $participants;
		}
		if ( ! $this->repository->schema_ready() ) {
			return $this->unavailable();
		}
		$conversation = $this->repository->find_conversation( $participants['order_id'] );
		if ( ! is_array( $conversation ) || ! $this->matches( $conversation, $participants ) ) {
			return $this->not_found();
		}
		return $conversation;
	}

	public function open_conversation( $order_id, $authenticated_user_id ) {
		$conversation = $this->get_or_create_authorized_conversation( $order_id, $authenticated_user_id );
		if ( is_wp_error( $conversation ) ) {
			return $conversation;
		}
		return $this->normalize_conversation_for_user( $conversation, $authenticated_user_id );
	}

	public function authorize_conversation_access( $conversation_id, $authenticated_user_id ) {
		return $this->authorize_conversation( $conversation_id, $authenticated_user_id );
	}

	public function list_conversations( $authenticated_user_id, $page = 1, $per_page = 20 ) {
		if ( ! $this->positive_id( $authenticated_user_id ) ) {
			return $this->error( 'gfvw_auth_required', 'Authentication required.', 401 );
		}
		if ( ! $this->repository->schema_ready() ) {
			return $this->unavailable();
		}
		$result = $this->repository->list_conversations( $authenticated_user_id, $page, $per_page );
		if ( is_wp_error( $result ) ) {
			return $this->map_repository_error( $result );
		}
		$items = array();
		foreach ( $result['items'] as $conversation ) {
			$authorized = $this->authorize_conversation( $conversation['id'], $authenticated_user_id );
			if ( is_wp_error( $authorized ) ) {
				continue;
			}
			$normalized = $this->normalize_conversation_for_user( $authorized['conversation'], $authenticated_user_id, $authorized['participants'] );
			if ( is_wp_error( $normalized ) ) {
				if ( 'gfvw_chat_unavailable' === $normalized->get_error_code() ) {
					return $normalized;
				}
				continue;
			}
			$items[] = $normalized;
		}
		$page = max( 1, (int) $page );
		$per_page = max( 1, min( 50, (int) $per_page ) );
		$total = max( 0, (int) $result['total'] );
		return array(
			'items' => $items,
			'page' => $page,
			'per_page' => $per_page,
			'total' => $total,
			'total_pages' => $total ? (int) ceil( $total / $per_page ) : 0,
		);
	}

	public function send_text_message( $order_id, $authenticated_user_id, $body, $client_nonce = null ) {
		$conversation = $this->get_or_create_authorized_conversation( $order_id, $authenticated_user_id );
		if ( is_wp_error( $conversation ) ) {
			return $conversation;
		}
		return $this->repository->insert_text_message( $conversation['id'], (int) $authenticated_user_id, $body, $client_nonce );
	}

	public function send_conversation_message( $conversation_id, $authenticated_user_id, $body, $client_nonce = null ) {
		$authorized = $this->authorize_conversation( $conversation_id, $authenticated_user_id );
		if ( is_wp_error( $authorized ) ) {
			return $authorized;
		}
		if ( ! is_string( $body ) || '' === $this->plain_text( $body ) ) {
			return $this->error( 'gfvw_invalid_message', 'A text message is required.', 400 );
		}
		if ( is_string( $client_nonce ) && $this->text_length( trim( $client_nonce ) ) > 64 ) {
			return $this->error( 'gfvw_invalid_message', 'The message is invalid.', 400 );
		}
		$message = $this->repository->insert_text_message( $authorized['conversation']['id'], (int) $authenticated_user_id, $body, $client_nonce );
		if ( is_wp_error( $message ) ) {
			return $this->map_repository_error( $message );
		}
		return $this->normalize_message_for_user( $message, $authenticated_user_id );
	}

	public function send_image_message( $conversation_id, $authenticated_user_id, $file, $caption, $client_nonce ) {
		$authorized = $this->authorize_conversation( $conversation_id, $authenticated_user_id );
		if ( is_wp_error( $authorized ) ) {
			return $authorized;
		}
		if ( ! is_string( $client_nonce ) || '' === trim( $client_nonce ) || $this->text_length( trim( $client_nonce ) ) > 64 ) {
			return $this->error( 'gfvw_invalid_message', 'The image message is invalid.', 400 );
		}
		$client_nonce = trim( $client_nonce );
		$caption = is_string( $caption ) ? $this->plain_text( $caption ) : '';
		if ( $this->text_length( $caption ) > 4000 ) {
			return $this->error( 'gfvw_invalid_message', 'The caption is too long.', 400 );
		}
		$existing = $this->repository->find_message_by_nonce( $authorized['conversation']['id'], (int) $authenticated_user_id, $client_nonce );
		if ( is_wp_error( $existing ) ) {
			return $this->map_repository_error( $existing );
		}
		if ( is_array( $existing ) ) {
			if ( 1 !== (int) $existing['attachment_count'] ) {
				return $this->error( 'gfvw_nonce_conflict', 'The message nonce is already in use.', 409 );
			}
			$existing_message = $this->repository->find_message_with_attachments( $existing['id'] );
			return is_array( $existing_message ) && 1 === count( $existing_message['attachments'] ) ? $this->normalize_message_for_user( $existing_message, $authenticated_user_id ) : $this->unavailable();
		}
		$recent = $this->repository->count_recent_image_messages( $authorized['conversation']['id'], (int) $authenticated_user_id, gmdate( 'Y-m-d H:i:s', time() - 60 ) );
		if ( is_wp_error( $recent ) ) {
			return $this->map_repository_error( $recent );
		}
		if ( (int) $recent >= 5 ) {
			return $this->error( 'gfvw_chat_rate_limited', 'Image sending is temporarily limited.', 429 );
		}
		$stored = $this->attachment_service->store_normalized_image( $file );
		if ( is_wp_error( $stored ) ) {
			return $this->map_repository_error( $stored );
		}
		$message = $this->repository->insert_image_message( $authorized['conversation']['id'], (int) $authenticated_user_id, $caption, $client_nonce, $stored );
		if ( is_wp_error( $message ) ) {
			$this->attachment_service->delete_stored_file( $stored );
			return $this->map_repository_error( $message );
		}
		if ( ! empty( $message['_idempotent'] ) ) {
			$this->attachment_service->delete_stored_file( $stored );
			unset( $message['_idempotent'] );
		}
		return $this->normalize_message_for_user( $message, $authenticated_user_id );
	}

	public function get_attachment_for_user( $conversation_id, $attachment_id, $authenticated_user_id ) {
		$authorized = $this->authorize_conversation( $conversation_id, $authenticated_user_id );
		if ( is_wp_error( $authorized ) ) {
			return $authorized;
		}
		return $this->attachment_service->get_private_attachment( $this->repository, $authorized['conversation']['id'], $attachment_id, (int) $authenticated_user_id );
	}

	public function fetch_conversation_messages( $conversation_id, $authenticated_user_id, $before_id = 0, $per_page = 30 ) {
		$authorized = $this->authorize_conversation( $conversation_id, $authenticated_user_id );
		if ( is_wp_error( $authorized ) ) {
			return $authorized;
		}
		$page = $this->repository->fetch_messages( $authorized['conversation']['id'], $before_id, $per_page );
		if ( is_wp_error( $page ) ) {
			return $this->map_repository_error( $page );
		}
		$items = array();
		foreach ( $page['items'] as $message ) {
			$items[] = $this->normalize_message_for_user( $message, $authenticated_user_id );
		}
		return array(
			'items' => $items,
			'has_more' => (bool) $page['has_more'],
			'next_before_id' => $page['next_before_id'],
		);
	}

	public function mark_conversation_read( $conversation_id, $authenticated_user_id, $last_read_message_id ) {
		$authorized = $this->authorize_conversation( $conversation_id, $authenticated_user_id );
		if ( is_wp_error( $authorized ) ) {
			return $authorized;
		}
		$cursor = $this->repository->advance_read_cursor( $authorized['conversation']['id'], (int) $authenticated_user_id, $last_read_message_id );
		if ( is_wp_error( $cursor ) ) {
			return $this->map_repository_error( $cursor );
		}
		$unread = $this->repository->unread_count( $authorized['conversation']['id'], (int) $authenticated_user_id );
		if ( is_wp_error( $unread ) ) {
			return $this->map_repository_error( $unread );
		}
		return array( 'conversation_id' => (int) $conversation_id, 'last_read_message_id' => (int) $cursor, 'unread_count' => (int) $unread );
	}

	public function fetch_messages( $order_id, $authenticated_user_id, $before_id = 0, $per_page = 50 ) {
		$conversation = $this->get_authorized_conversation( $order_id, $authenticated_user_id );
		if ( is_wp_error( $conversation ) ) {
			return $conversation;
		}
		$page = $this->repository->fetch_messages( $conversation['id'], $before_id, $per_page );
		if ( is_wp_error( $page ) ) {
			return $page;
		}
		$unread = $this->repository->unread_count( $conversation['id'], (int) $authenticated_user_id );
		if ( is_wp_error( $unread ) ) {
			return $unread;
		}
		return array(
			'conversation_id' => (int) $conversation['id'],
			'order_id' => (int) $conversation['order_id'],
			'items' => $page['items'],
			'has_more' => (bool) $page['has_more'],
			'next_before_id' => $page['next_before_id'],
			'unread_count' => $unread,
		);
	}

	public function mark_read( $order_id, $authenticated_user_id, $last_read_message_id ) {
		$conversation = $this->get_authorized_conversation( $order_id, $authenticated_user_id );
		if ( is_wp_error( $conversation ) ) {
			return $conversation;
		}
		$cursor = $this->repository->advance_read_cursor( $conversation['id'], (int) $authenticated_user_id, $last_read_message_id );
		if ( is_wp_error( $cursor ) ) {
			return $cursor;
		}
		$unread = $this->repository->unread_count( $conversation['id'], (int) $authenticated_user_id );
		if ( is_wp_error( $unread ) ) {
			return $unread;
		}
		return array( 'conversation_id' => (int) $conversation['id'], 'last_read_message_id' => (int) $cursor, 'unread_count' => $unread );
	}

	public function unread_count( $order_id, $authenticated_user_id ) {
		$conversation = $this->get_authorized_conversation( $order_id, $authenticated_user_id );
		if ( is_wp_error( $conversation ) ) {
			return $conversation;
		}
		$unread = $this->repository->unread_count( $conversation['id'], (int) $authenticated_user_id );
		return is_wp_error( $unread ) ? $unread : array( 'conversation_id' => (int) $conversation['id'], 'unread_count' => $unread );
	}

	private function authorize_conversation( $conversation_id, $authenticated_user_id ) {
		if ( ! $this->positive_id( $authenticated_user_id ) ) {
			return $this->error( 'gfvw_auth_required', 'Authentication required.', 401 );
		}
		if ( ! $this->positive_id( $conversation_id ) ) {
			return $this->not_found();
		}
		if ( ! $this->repository->schema_ready() ) {
			return $this->unavailable();
		}
		$conversation = $this->repository->find_conversation_by_id( $conversation_id );
		if ( ! is_array( $conversation ) ) {
			return $this->not_found();
		}
		$participants = $this->resolve_order_participants( $conversation['order_id'], $authenticated_user_id );
		if ( is_wp_error( $participants ) || ! $this->matches( $conversation, $participants ) ) {
			return $this->not_found();
		}
		return array( 'conversation' => $conversation, 'participants' => $participants );
	}

	private function normalize_conversation_for_user( $conversation, $authenticated_user_id, $known_participants = null ) {
		$participants = is_array( $known_participants ) ? $known_participants : $this->resolve_order_participants( $conversation['order_id'], $authenticated_user_id );
		if ( is_wp_error( $participants ) || ! $this->matches( $conversation, $participants ) ) {
			return $this->not_found();
		}
		$resolved = $this->order_service->resolve_chat_order( $conversation['order_id'] );
		if ( is_wp_error( $resolved ) || ! is_array( $resolved ) || ! isset( $resolved['order'], $resolved['vendor_id'] ) || (int) $resolved['vendor_id'] !== (int) $participants['vendor_user_id'] ) {
			return $this->not_found();
		}
		$order = $resolved['order'];
		$is_buyer = (int) $authenticated_user_id === (int) $participants['buyer_user_id'];
		$counterpart_id = $is_buyer ? $participants['vendor_user_id'] : $participants['buyer_user_id'];
		$counterpart = $this->user_display( $counterpart_id );
		$latest = $this->repository->find_latest_message( $conversation['id'] );
		if ( is_wp_error( $latest ) ) {
			return $this->map_repository_error( $latest );
		}
		$unread = $this->repository->unread_count( $conversation['id'], (int) $authenticated_user_id );
		if ( is_wp_error( $unread ) ) {
			return $this->map_repository_error( $unread );
		}
		$last_message = null;
		if ( is_array( $latest ) ) {
			$last_message = array(
				'id' => (int) $latest['id'],
				'body_preview' => $this->preview( $latest['body'] ),
				'is_mine' => (int) $latest['sender_user_id'] === (int) $authenticated_user_id,
				'created_at' => $latest['created_at'],
			);
		}
		$status = method_exists( $order, 'get_status' ) ? sanitize_key( (string) $order->get_status() ) : 'unknown';
		$status_label = function_exists( 'wc_get_order_status_name' ) ? wc_get_order_status_name( $status ) : ucwords( str_replace( '-', ' ', $status ) );
		return array(
			'id' => (int) $conversation['id'],
			'order' => array(
				'id' => absint( $order->get_id() ),
				'number' => method_exists( $order, 'get_order_number' ) ? sanitize_text_field( (string) $order->get_order_number() ) : (string) absint( $order->get_id() ),
				'status' => $status,
				'status_label' => sanitize_text_field( (string) $status_label ),
			),
			'counterpart' => array( 'display_name' => $counterpart, 'role' => $is_buyer ? 'vendor' : 'buyer' ),
			'last_message' => $last_message,
			'unread_count' => (int) $unread,
			'status' => isset( $conversation['status'] ) ? sanitize_key( (string) $conversation['status'] ) : 'open',
			'updated_at' => $conversation['updated_at'] ?? null,
		);
	}

	private function normalize_message_for_user( $message, $authenticated_user_id ) {
		$attachments = array();
		if ( ! empty( $message['attachments'] ) && is_array( $message['attachments'] ) ) {
			foreach ( $message['attachments'] as $attachment ) {
				if ( ! is_array( $attachment ) ) {
					continue;
				}
				$attachments[] = array(
					'id' => (int) ( $attachment['id'] ?? 0 ),
					'mime_type' => sanitize_text_field( (string) ( $attachment['mime_type'] ?? '' ) ),
					'byte_size' => (int) ( $attachment['byte_size'] ?? 0 ),
					'width' => isset( $attachment['width'] ) ? (int) $attachment['width'] : null,
					'height' => isset( $attachment['height'] ) ? (int) $attachment['height'] : null,
				);
			}
		}
		return array(
			'id' => (int) $message['id'],
			'body' => (string) $message['body'],
			'is_mine' => (int) $message['sender_user_id'] === (int) $authenticated_user_id,
			'attachment_count' => (int) ( $message['attachment_count'] ?? count( $attachments ) ),
			'attachments' => $attachments,
			'created_at' => $message['created_at'] ?? null,
		);
	}

	private function user_display( $user_id ) {
		if ( ! function_exists( 'get_userdata' ) ) {
			return 'GalleryFlora user';
		}
		$user = get_userdata( (int) $user_id );
		if ( ! is_object( $user ) ) {
			return 'GalleryFlora user';
		}
		$name = isset( $user->display_name ) ? $user->display_name : ( isset( $user->user_login ) ? $user->user_login : '' );
		$name = sanitize_text_field( (string) $name );
		return '' !== $name ? $name : 'GalleryFlora user';
	}

	private function preview( $body ) {
		$body = (string) $body;
		return $this->text_length( $body ) > 120 ? ( function_exists( 'mb_substr' ) ? mb_substr( $body, 0, 117, 'UTF-8' ) : substr( $body, 0, 117 ) ) . '...' : $body;
	}

	private function plain_text( $body ) {
		if ( ! is_string( $body ) ) {
			return '';
		}
		$body = function_exists( 'sanitize_textarea_field' ) ? sanitize_textarea_field( $body ) : trim( strip_tags( $body ) );
		return trim( (string) $body );
	}

	private function matches( $conversation, $participants ) {
		return is_array( $participants ) && $this->repository->participants_match( $conversation, $participants['order_id'], $participants['buyer_user_id'], $participants['vendor_user_id'] );
	}

	private function positive_id( $value ) {
		return ( is_int( $value ) || ( is_string( $value ) && ctype_digit( $value ) ) ) && (int) $value > 0;
	}

	private function text_length( $value ) {
		return function_exists( 'mb_strlen' ) ? mb_strlen( (string) $value, 'UTF-8' ) : strlen( (string) $value );
	}

	private function is_administrator( $user_id ) {
		if ( ! function_exists( 'get_userdata' ) ) {
			return false;
		}
		$user = get_userdata( (int) $user_id );
		return is_object( $user ) && isset( $user->roles ) && is_array( $user->roles ) && in_array( 'administrator', $user->roles, true );
	}

	private function not_found() {
		return $this->error( 'gfvw_chat_not_found', 'Chat conversation was not found.', 404 );
	}

	private function unavailable() {
		return $this->error( 'gfvw_chat_unavailable', 'Chat data is unavailable.', 503 );
	}

	private function map_repository_error( $error ) {
		if ( ! is_wp_error( $error ) ) {
			return $error;
		}
		$code = $error->get_error_code();
		if ( in_array( $code, array( 'gfvw_chat_not_found', 'gfvw_invalid_message', 'gfvw_message_too_long', 'gfvw_chat_rate_limited', 'gfvw_nonce_conflict', 'gfvw_invalid_image', 'gfvw_image_too_large', 'gfvw_image_dimensions_invalid', 'gfvw_unsupported_image_type' ), true ) ) {
			return $error;
		}
		return $this->unavailable();
	}

	private function error( $code, $message, $status ) {
		return GFVW_Response_Normalizer::error( $code, $message, $status );
	}
}
