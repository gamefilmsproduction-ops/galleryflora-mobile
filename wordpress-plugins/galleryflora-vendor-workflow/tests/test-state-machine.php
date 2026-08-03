<?php

use GFVW\GFVW_Order_Service;
use GFVW\GFVW_Response_Normalizer;

final class GFVW_Test_Date {
	public function format( $format ) {
		return '2026-01-01T00:00:00+00:00';
	}
}

final class GFVW_Test_Item {
	public function get_name() { return 'Test rose'; }
	public function get_product_id() { return 100002; }
	public function get_quantity() { return 2; }
	public function get_total() { return '12.50'; }
}

if ( ! class_exists( 'WP_Error' ) ) {
	class WP_Error {
		private $code;
		public function __construct( $code ) { $this->code = $code; }
		public function get_error_code() { return $this->code; }
	}
}
if ( ! function_exists( 'is_wp_error' ) ) {
	function is_wp_error( $value ) { return $value instanceof WP_Error; }
}
if ( ! class_exists( 'WP_Query' ) ) {
	class WP_Query {
		public $found_posts = 0;
		public $max_num_pages = 0;
		public $posts = array();
	}
}
if ( ! class_exists( 'WC_Order' ) ) {
	class WC_Order {}
}

final class GFVW_Test_Dokan_Order_Service {
	public $result;
	public $calls = array();
	public function __construct( $result ) { $this->result = $result; }
	public function all( $args ) { $this->calls[] = $args; return $this->result; }
}

final class GFVW_Test_Dokan {
	public $order;
	public function __construct( $order ) { $this->order = $order; }
}

final class GFVW_Test_Order extends WC_Order {
	private $id;
	private $parent_id;
	private $status;
	private $meta;
	public function __construct( $id = 100001, $parent_id = 200001, $status = 'processing', $meta = array() ) {
		$this->id = $id;
		$this->parent_id = $parent_id;
		$this->status = $status;
		$this->meta = $meta;
	}
	public function get_parent_id() { return (int) $this->parent_id; }
	public function get_id() { return $this->id; }
	public function get_order_number() { return 'TEST-' . $this->id; }
	public function get_date_created() { return new GFVW_Test_Date(); }
	public function get_status() { return $this->status; }
	public function get_currency() { return 'EUR'; }
	public function get_total() { return '25.00'; }
	public function get_items() { return array( 19 => new GFVW_Test_Item() ); }
	public function get_meta( $key, $single = true ) { return $this->meta[ $key ] ?? ''; }
	public function update_meta_data( $key, $value ) { $this->meta[ $key ] = $value; }
	public function save() { $GLOBALS['gfvw_test_save_count'] = ( $GLOBALS['gfvw_test_save_count'] ?? 0 ) + 1; }
}

// Non-production pure-function checks. Never run against a WordPress installation.
if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . DIRECTORY_SEPARATOR );
}
if ( ! function_exists( 'absint' ) ) {
	function absint( $value ) {
		return abs( (int) $value );
	}
}
if ( ! function_exists( 'sanitize_key' ) ) {
	function sanitize_key( $value ) {
		return preg_replace( '/[^a-z0-9_\-]/', '', strtolower( (string) $value ) );
	}
}
if ( ! function_exists( 'sanitize_text_field' ) ) {
	function sanitize_text_field( $value ) {
		return trim( strip_tags( (string) $value ) );
	}
}
if ( ! function_exists( 'wc_get_order' ) ) {
	function wc_get_order( $order_id ) { return $GLOBALS['gfvw_test_order'] ?? null; }
}
if ( ! function_exists( 'dokan' ) ) {
	function dokan() { return $GLOBALS['gfvw_test_dokan'] ?? null; }
}
if ( ! function_exists( 'dokan_is_user_seller' ) ) {
	function dokan_is_user_seller( $user_id ) { return 42 === (int) $user_id; }
}
if ( ! function_exists( 'dokan_is_sub_order' ) ) {
	function dokan_is_sub_order( $order ) {
		if ( false === ( $GLOBALS['gfvw_test_suborder_helper_available'] ?? true ) ) {
			throw new RuntimeException( 'synthetic unavailable helper' );
		}
		return (bool) ( $GLOBALS['gfvw_test_suborder'] ?? false ) && $order instanceof WC_Order;
	}
}
if ( ! function_exists( 'dokan_get_seller_id_by_order' ) ) {
	function dokan_get_seller_id_by_order( $order ) { return $order instanceof WC_Order ? (int) ( $GLOBALS['gfvw_test_resolved_vendor'] ?? 0 ) : 0; }
}
if ( ! function_exists( 'dokan_is_seller_has_order' ) ) {
	function dokan_is_seller_has_order( $vendor_id, $order_id ) {
		$owned_ids = $GLOBALS['gfvw_test_owned_order_ids'] ?? array( 100001 );
		return 42 === (int) $vendor_id && in_array( (int) $order_id, array_map( 'intval', $owned_ids ), true ) && (bool) ( $GLOBALS['gfvw_test_seller_owns'] ?? false );
	}
}
if ( ! function_exists( 'dokan_get_seller_orders' ) ) {
	function dokan_get_seller_orders( $seller_id, $args ) {
		$GLOBALS['gfvw_test_fallback_used'] = true;
		$GLOBALS['gfvw_test_fallback_args'] = array( $seller_id, $args );
		return $GLOBALS['gfvw_test_fallback_result'] ?? array();
	}
}
require_once dirname( __DIR__ ) . '/includes/class-gfvw-response-normalizer.php';
require_once dirname( __DIR__ ) . '/includes/class-gfvw-order-service.php';

$assertions = 0;
$fail = static function ( $condition, $message ) use ( &$assertions ) {
	$assertions++;
	if ( ! $condition ) {
		fwrite( STDERR, "FAIL: {$message}\n" );
		exit( 1 );
	}
};

$fail( GFVW_Response_Normalizer::next_state( 'new', 'accept' ) === 'accepted', 'new -> accepted' );
$fail( GFVW_Response_Normalizer::next_state( 'accepted', 'start_preparing' ) === 'preparing', 'accepted -> preparing' );
$fail( GFVW_Response_Normalizer::next_state( 'preparing', 'mark_ready' ) === 'ready_for_dispatch', 'preparing -> ready' );
$fail( GFVW_Response_Normalizer::next_state( 'ready_for_dispatch', 'hand_to_delivery' ) === 'handed_to_delivery', 'ready -> handed' );
$fail( GFVW_Response_Normalizer::next_state( 'new', 'mark_ready' ) === null, 'skipped transition rejected' );
$fail( GFVW_Response_Normalizer::next_state( 'accepted', 'accept' ) === null, 'repeated action rejected' );
$fail( GFVW_Response_Normalizer::next_state( 'handed_to_delivery', 'start_preparing' ) === null, 'backward transition rejected' );
$fail( GFVW_Response_Normalizer::next_state( 'new', 'unknown_action' ) === null, 'unknown action rejected' );
$fail( GFVW_Response_Normalizer::next_state( 'unknown', 'accept' ) === null, 'unknown state rejected' );
$fail( GFVW_Response_Normalizer::normalize_state( 'completed' ) === 'unknown', 'unsupported stored state is safe' );

$event = static function ( $index ) {
	return array(
		'vendor_user_id' => 100000 + $index,
		'action' => 'accept',
		'previous_state' => 'new',
		'new_state' => 'accepted',
		'timestamp' => sprintf( '2026-01-01T00:%02d:00+00:00', $index ),
	);
};

$history = array();
for ( $index = 1; $index <= 49; $index++ ) {
	$history = GFVW_Order_Service::append_audit_entry( $history, $event( $index ) );
}
$history = GFVW_Order_Service::append_audit_entry( $history, $event( 50 ) );
$fail( count( $history ) === 50, '49 entries plus one new event remains 50' );
$fail( $history[0]['vendor_user_id'] === 100001 && $history[49]['vendor_user_id'] === 100050, '50-entry chronological bounds are preserved' );

$history = array();
for ( $index = 1; $index <= 50; $index++ ) {
	$history = GFVW_Order_Service::append_audit_entry( $history, $event( $index ) );
}
$history = GFVW_Order_Service::append_audit_entry( $history, $event( 51 ) );
$fail( count( $history ) === 50, '50 entries plus one new event remains 50' );
$fail( $history[0]['vendor_user_id'] === 100002 && $history[49]['vendor_user_id'] === 100051, 'oldest event is removed after overflow' );

$history = array();
for ( $index = 1; $index <= 55; $index++ ) {
	$history = GFVW_Order_Service::append_audit_entry( $history, $event( $index ) );
}
$fail( count( $history ) === GFVW_Order_Service::MAX_AUDIT_ENTRIES, 'audit history is capped at exactly 50 entries' );
$fail( $history[0]['vendor_user_id'] === 100006 && $history[49]['vendor_user_id'] === 100055, 'pre-existing overflow retains newest 50 events' );
$fail( $history[0]['timestamp'] < $history[49]['timestamp'], 'audit chronological order is preserved' );
$fail( $history[49]['new_state'] === 'accepted', 'newest event remains last' );
$duplicate = GFVW_Order_Service::append_audit_entry( $history, $event( 55 ) );
$fail( count( $duplicate ) === count( $history ), 'duplicate audit transition is suppressed' );
$fail( GFVW_Order_Service::MAX_AUDIT_ENTRIES === 50, 'audit history limit is exactly 50' );
$fail( GFVW_Response_Normalizer::next_state( 'new', 'mark_ready' ) === null && count( $history ) === 50, 'invalid transition does not alter history' );
$fail( $history[0]['vendor_user_id'] === 100006 && $history[49]['vendor_user_id'] === 100055, 'audit entries are sanitized and bounded' );

$normalized = GFVW_Response_Normalizer::normalize_order( new GFVW_Test_Order(), 'accepted' );
$fail( array_keys( $normalized ) === array( 'id', 'number', 'date', 'woo_status', 'fulfillment_state', 'allowed_next_action', 'currency', 'vendor_total', 'line_items' ), 'normalized order fields are allowlisted' );
$fail( array_keys( $normalized['line_items'][0] ) === array( 'id', 'product_id', 'name', 'quantity', 'total' ), 'normalized line item fields are allowlisted' );
$fail( $normalized['fulfillment_state'] === 'accepted' && $normalized['allowed_next_action'] === 'start_preparing', 'normalized state and next action are persisted safely' );

$test_order = new GFVW_Test_Order( 100001, 200001 );
$modern = new GFVW_Test_Dokan_Order_Service( array( 100001 ) );
$GLOBALS['gfvw_test_order'] = $test_order;
$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( $modern );
$GLOBALS['gfvw_test_suborder'] = true;
$GLOBALS['gfvw_test_suborder_helper_available'] = true;
$GLOBALS['gfvw_test_resolved_vendor'] = 42;
$GLOBALS['gfvw_test_seller_owns'] = true;
$GLOBALS['gfvw_test_owned_order_ids'] = array( 100001 );
$GLOBALS['gfvw_test_fallback_used'] = false;
$service = new GFVW_Order_Service();
$listed = $service->list_orders( 42, 2, 12 );
$fail( ! is_wp_error( $listed ) && count( $listed['orders'] ) === 1, 'modern Dokan order service lists a verified vendor order' );
$fail( $modern->calls[0]['seller_id'] === 42 && $modern->calls[0]['paged'] === 2 && $modern->calls[0]['posts_per_page'] === 12, 'seller_id is injected server-side with clamped pagination' );
$fail( false === $GLOBALS['gfvw_test_fallback_used'], 'deprecated seller order helper is not used when modern service exists' );

$client_override = $service->list_orders( 99, 1, 12 );
$fail( ! is_wp_error( $client_override ) && count( $client_override['orders'] ) === 0, 'a client-supplied vendor override cannot claim another seller order' );

$GLOBALS['gfvw_test_dokan'] = null;
$GLOBALS['gfvw_test_fallback_result'] = array( 100001 );
$GLOBALS['gfvw_test_fallback_used'] = false;
$fallback = $service->list_orders( 42, 1, 12 );
$fail( ! is_wp_error( $fallback ) && $GLOBALS['gfvw_test_fallback_used'], 'deprecated helper is used only as a compatibility fallback' );
$fail( $GLOBALS['gfvw_test_fallback_args'][0] === 42 && $GLOBALS['gfvw_test_fallback_args'][1]['seller_id'] === 42, 'fallback receives the authenticated seller_id and safe arguments' );

$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( new GFVW_Test_Dokan_Order_Service( 'unexpected-shape' ) );
$unknown_shape = $service->list_orders( 42, 1, 12 );
$fail( is_wp_error( $unknown_shape ) && $unknown_shape->get_error_code() === 'gfvw_dependencies_unavailable', 'unknown listing result shape fails closed' );

$top_order = new GFVW_Test_Order( 100002, 0 );
$GLOBALS['gfvw_test_order'] = $top_order;
$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( new GFVW_Test_Dokan_Order_Service( array( 100002 ) ) );
$GLOBALS['gfvw_test_owned_order_ids'] = array( 100002 );
$GLOBALS['gfvw_test_suborder'] = false;
$GLOBALS['gfvw_test_resolved_vendor'] = 42;
$GLOBALS['gfvw_test_seller_owns'] = true;
$top_listed = $service->list_orders( 42, 1, 12 );
$fail( ! is_wp_error( $top_listed ) && count( $top_listed['orders'] ) === 1, 'valid single-vendor top-level order is listed' );
$fail( $top_listed['orders'][0]['fulfillment_state'] === 'new', 'top-level order defaults to new fulfillment state' );
$fail( $top_order instanceof WC_Order, 'WC_Order subclass is accepted' );
$top_status = $top_order->get_status();
$top_transitions = array( 'accept', 'start_preparing', 'mark_ready', 'hand_to_delivery' );
foreach ( $top_transitions as $top_action ) {
	$top_transition = $service->transition( 100002, 42, $top_action );
	$fail( ! is_wp_error( $top_transition ), 'single-vendor top-level transition ' . $top_action . ' succeeds' );
}
$fail( $top_order->get_meta( GFVW_Order_Service::FULFILLMENT_META, true ) === 'handed_to_delivery', 'top-level order completes the fulfillment chain' );
$fail( $top_order->get_status() === $top_status, 'top-level fulfillment does not modify WooCommerce core status' );

$parent_with_suborders = new GFVW_Test_Order( 100003, 0, 'on-hold', array( 'has_sub_order' => true ) );
$GLOBALS['gfvw_test_order'] = $parent_with_suborders;
$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( new GFVW_Test_Dokan_Order_Service( array( 100003 ) ) );
$GLOBALS['gfvw_test_owned_order_ids'] = array( 100003 );
$GLOBALS['gfvw_test_suborder'] = false;
$GLOBALS['gfvw_test_resolved_vendor'] = 42;
$GLOBALS['gfvw_test_seller_owns'] = true;
$parent_listing = $service->list_orders( 42, 1, 12 );
$fail( ! is_wp_error( $parent_listing ) && count( $parent_listing['orders'] ) === 0, 'top-level multi-vendor parent is rejected from listing' );
$parent_transition = $service->transition( 100003, 42, 'accept' );
$fail( is_wp_error( $parent_transition ) && $parent_transition->get_error_code() === 'gfvw_order_not_found', 'top-level multi-vendor parent is rejected from transition' );

$foreign_top_order = new GFVW_Test_Order( 100004, 0 );
$GLOBALS['gfvw_test_order'] = $foreign_top_order;
$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( new GFVW_Test_Dokan_Order_Service( array( 100004 ) ) );
$GLOBALS['gfvw_test_owned_order_ids'] = array( 100004 );
$GLOBALS['gfvw_test_suborder'] = false;
$GLOBALS['gfvw_test_resolved_vendor'] = 7;
$GLOBALS['gfvw_test_seller_owns'] = true;
$foreign_top = $service->list_orders( 42, 1, 12 );
$fail( ! is_wp_error( $foreign_top ) && count( $foreign_top['orders'] ) === 0, 'foreign vendor top-level order is rejected' );

$unresolved_top_order = new GFVW_Test_Order( 100005, 0 );
$GLOBALS['gfvw_test_order'] = $unresolved_top_order;
$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( new GFVW_Test_Dokan_Order_Service( array( 100005 ) ) );
$GLOBALS['gfvw_test_owned_order_ids'] = array( 100005 );
$GLOBALS['gfvw_test_resolved_vendor'] = 0;
$GLOBALS['gfvw_test_seller_owns'] = true;
$unresolved_top = $service->list_orders( 42, 1, 12 );
$fail( ! is_wp_error( $unresolved_top ) && count( $unresolved_top['orders'] ) === 0, 'seller resolver returning zero is rejected' );

$unowned_top_order = new GFVW_Test_Order( 100006, 0 );
$GLOBALS['gfvw_test_order'] = $unowned_top_order;
$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( new GFVW_Test_Dokan_Order_Service( array( 100006 ) ) );
$GLOBALS['gfvw_test_owned_order_ids'] = array( 100006 );
$GLOBALS['gfvw_test_resolved_vendor'] = 42;
$GLOBALS['gfvw_test_seller_owns'] = false;
$unowned_top = $service->list_orders( 42, 1, 12 );
$fail( ! is_wp_error( $unowned_top ) && count( $unowned_top['orders'] ) === 0, 'seller ownership helper false is rejected' );

$GLOBALS['gfvw_test_order'] = new GFVW_Test_Order( 100007, 0 );
$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( new GFVW_Test_Dokan_Order_Service( array( 100007 ) ) );
$GLOBALS['gfvw_test_owned_order_ids'] = array( 100007 );
$GLOBALS['gfvw_test_resolved_vendor'] = 42;
$GLOBALS['gfvw_test_seller_owns'] = true;
$GLOBALS['gfvw_test_suborder_helper_available'] = false;
$missing_helper = $service->list_orders( 42, 1, 12 );
$fail( ! is_wp_error( $missing_helper ) && count( $missing_helper['orders'] ) === 0, 'unavailable Dokan sub-order helper fails closed' );
$GLOBALS['gfvw_test_suborder_helper_available'] = true;

$resolver_only_order = new GFVW_Test_Order( 100008, 200001 );
$GLOBALS['gfvw_test_order'] = $resolver_only_order;
$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( new GFVW_Test_Dokan_Order_Service( array( 100008 ) ) );
$GLOBALS['gfvw_test_owned_order_ids'] = array( 100008 );
$GLOBALS['gfvw_test_suborder'] = true;
$GLOBALS['gfvw_test_resolved_vendor'] = 7;
$GLOBALS['gfvw_test_seller_owns'] = true;
$resolver_only = $service->list_orders( 42, 1, 12 );
$fail( ! is_wp_error( $resolver_only ) && count( $resolver_only['orders'] ) === 0, 'resolver success alone is insufficient' );

$ownership_only_order = new GFVW_Test_Order( 100009, 200001 );
$GLOBALS['gfvw_test_order'] = $ownership_only_order;
$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( new GFVW_Test_Dokan_Order_Service( array( 100009 ) ) );
$GLOBALS['gfvw_test_owned_order_ids'] = array( 100009 );
$GLOBALS['gfvw_test_suborder'] = true;
$GLOBALS['gfvw_test_resolved_vendor'] = 42;
$GLOBALS['gfvw_test_seller_owns'] = false;
$ownership_only = $service->list_orders( 42, 1, 12 );
$fail( ! is_wp_error( $ownership_only ) && count( $ownership_only['orders'] ) === 0, 'seller ownership success is required alongside resolver success' );

$GLOBALS['gfvw_test_order'] = $test_order;
$GLOBALS['gfvw_test_dokan'] = new GFVW_Test_Dokan( new GFVW_Test_Dokan_Order_Service( array( 100001 ) ) );
$GLOBALS['gfvw_test_owned_order_ids'] = array( 100001 );
$GLOBALS['gfvw_test_suborder'] = true;
$GLOBALS['gfvw_test_resolved_vendor'] = 42;
$GLOBALS['gfvw_test_seller_owns'] = true;
$woo_status = $test_order->get_status();
$transition = $service->transition( 100001, 42, 'accept' );
$fail( ! is_wp_error( $transition ) && $test_order->get_status() === $woo_status, 'fulfillment transition does not modify WooCommerce core status' );

fwrite( STDOUT, "GFVW_STATE_TESTS_PASSED assertions={$assertions}\n" );
