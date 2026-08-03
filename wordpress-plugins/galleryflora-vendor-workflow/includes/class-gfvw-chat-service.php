<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

/**
 * Internal, order-scoped chat authorization and orchestration.
 *
 * The caller supplies only the canonical order ID and the authenticated
 * WordPress user ID. Participant identities are always derived server-side.
 */
final class GFVW_Chat_Service {
	private $repository;
	private $order_service;

	public function __construct( $repository = null, $order_service = null ) {
		$this->repository = is_object( $repository ) ? $repository : new GFVW_Chat_Repository();
		$this->order_service = is_object( $order_service ) ? $order_service : new GFVW_Order_Service();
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
			return $this->error( 'gfvw_dependencies_unavailable', 'Chat data is unavailable.', 503 );
		}
		$conversation = $this->repository->find_conversation( $participants['order_id'] );
		if ( is_wp_error( $conversation ) ) {
			return $conversation;
		}
		if ( is_array( $conversation ) ) {
			return $this->matches( $conversation, $participants ) ? $conversation : $this->not_found();
		}
		return $this->repository->create_conversation( $participants['order_id'], $participants['buyer_user_id'], $participants['vendor_user_id'] );
	}

	public function get_authorized_conversation( $order_id, $authenticated_user_id ) {
		$participants = $this->resolve_order_participants( $order_id, $authenticated_user_id );
		if ( is_wp_error( $participants ) ) {
			return $participants;
		}
		if ( ! $this->repository->schema_ready() ) {
			return $this->error( 'gfvw_dependencies_unavailable', 'Chat data is unavailable.', 503 );
		}
		$conversation = $this->repository->find_conversation( $participants['order_id'] );
		if ( ! is_array( $conversation ) || ! $this->matches( $conversation, $participants ) ) {
			return $this->not_found();
		}
		return $conversation;
	}

	public function send_text_message( $order_id, $authenticated_user_id, $body, $client_nonce = null ) {
		$conversation = $this->get_or_create_authorized_conversation( $order_id, $authenticated_user_id );
		if ( is_wp_error( $conversation ) ) {
			return $conversation;
		}
		return $this->repository->insert_text_message( $conversation['id'], (int) $authenticated_user_id, $body, $client_nonce );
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

	private function matches( $conversation, $participants ) {
		return $this->repository->participants_match( $conversation, $participants['order_id'], $participants['buyer_user_id'], $participants['vendor_user_id'] );
	}

	private function positive_id( $value ) {
		return ( is_int( $value ) || ( is_string( $value ) && ctype_digit( $value ) ) ) && (int) $value > 0;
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

	private function error( $code, $message, $status ) {
		return GFVW_Response_Normalizer::error( $code, $message, $status );
	}
}
