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

final class GFVW_Test_Order {
	public function get_id() { return 100001; }
	public function get_order_number() { return 'TEST-100001'; }
	public function get_date_created() { return new GFVW_Test_Date(); }
	public function get_status() { return 'processing'; }
	public function get_currency() { return 'EUR'; }
	public function get_total() { return '25.00'; }
	public function get_items() { return array( 19 => new GFVW_Test_Item() ); }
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

fwrite( STDOUT, "GFVW_STATE_TESTS_PASSED assertions={$assertions}\n" );
