<?php

use GFVW\GFVW_Order_Service;
use GFVW\GFVW_Response_Normalizer;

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

$fail = static function ( $condition, $message ) {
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
$fail( GFVW_Response_Normalizer::next_state( 'unknown', 'accept' ) === null, 'unknown state rejected' );

$history = array();
for ( $index = 1; $index <= 55; $index++ ) {
	$history = GFVW_Order_Service::append_audit_entry( $history, array(
		'vendor_user_id' => 17,
		'action' => 'accept',
		'previous_state' => 'new',
		'new_state' => 'accepted',
		'timestamp' => '2026-01-01T00:00:00+00:00',
	) );
}
$fail( count( $history ) === 50, 'audit history is capped at 50 entries' );
$fail( $history[0]['vendor_user_id'] === 17 && $history[49]['new_state'] === 'accepted', 'audit entries are sanitized' );

fwrite( STDOUT, "GFVW_STATE_TESTS_PASSED\n" );
