<?php

use GFVW\GFVW_Account_Service;

final class GFVW_Account_Test_Order {
	private $customer_id;
	public function __construct( $customer_id ) { $this->customer_id = $customer_id; }
	public function get_customer_id() { return $this->customer_id; }
}

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . DIRECTORY_SEPARATOR );
}

if ( ! function_exists( 'absint' ) ) {
	function absint( $value ) {
		return abs( (int) $value );
	}
}

require_once dirname( __DIR__ ) . '/includes/class-gfvw-response-normalizer.php';
require_once dirname( __DIR__ ) . '/includes/class-gfvw-account-service.php';

$assertions = 0;
$failures = array();
$check = static function ( $condition, $message ) use ( &$assertions, &$failures ) {
	$assertions++;
	if ( ! $condition ) {
		$failures[] = $message;
	}
};

$check( in_array( 'billing', GFVW_Account_Service::ALLOWED_ADDRESS_GROUPS, true ), 'billing addresses are supported' );
$check( in_array( 'shipping', GFVW_Account_Service::ALLOWED_ADDRESS_GROUPS, true ), 'shipping addresses are supported' );
$check( in_array( 'country', GFVW_Account_Service::ALLOWED_ADDRESS_FIELDS, true ), 'country is supported' );
$check( in_array( 'postcode', GFVW_Account_Service::ALLOWED_ADDRESS_FIELDS, true ), 'postcode is supported' );
$check( true === GFVW_Account_Service::validate_address_payload( array() ), 'empty partial address is valid' );
$check( true === GFVW_Account_Service::validate_address_payload( array( 'billing' => array( 'city' => 'X' ) ) ), 'billing city is valid' );
$check( true === GFVW_Account_Service::validate_address_payload( array( 'shipping' => array( 'country' => 'NL' ) ) ), 'shipping country is valid' );
$check( 'invalid' === GFVW_Account_Service::validate_address_payload( 'not-an-address' ), 'non-array address is rejected' );
$check( 'invalid' === GFVW_Account_Service::validate_address_payload( array( 'billing' => 'not-an-array' ) ), 'non-array address group is rejected' );
$check( 'unknown_address_field' === GFVW_Account_Service::validate_address_payload( array( 'billing' => array( 'customer_id' => 9 ) ) ), 'customer ID address field is rejected' );
$check( true === GFVW_Account_Service::validate_profile_payload( array( 'first_name' => 'A' ) ), 'first name profile update is valid' );
$check( true === GFVW_Account_Service::validate_profile_payload( array( 'last_name' => 'B', 'display_name' => 'C' ) ), 'safe profile fields are valid' );
$check( 'invalid' === GFVW_Account_Service::validate_profile_payload( null ), 'non-array profile is rejected' );
$check( 'unknown_profile_field' === GFVW_Account_Service::validate_profile_payload( array( 'role' => 'administrator' ) ), 'role profile field is rejected' );
$check( 'unknown_profile_field' === GFVW_Account_Service::validate_profile_payload( array( 'user_login' => 'other' ) ), 'username profile field is rejected' );
$check( true === GFVW_Account_Service::validate_password_payload( array( 'current_password' => 'old', 'new_password' => 'new-pass-1', 'confirm_password' => 'new-pass-1' ) ), 'matching password payload is valid' );
$check( 'invalid' === GFVW_Account_Service::validate_password_payload( array( 'current_password' => 'old' ) ), 'incomplete password payload is rejected' );
$check( 'mismatch' === GFVW_Account_Service::validate_password_payload( array( 'current_password' => 'old', 'new_password' => 'short', 'confirm_password' => 'short' ) ), 'short password is rejected' );
$check( 'mismatch' === GFVW_Account_Service::validate_password_payload( array( 'current_password' => 'old', 'new_password' => 'new-pass-1', 'confirm_password' => 'different' ) ), 'mismatched password is rejected' );
$check( 'invalid' === GFVW_Account_Service::validate_password_payload( array( 'current_password' => 'old', 'new_password' => 'new-pass-1', 'confirm_password' => 'new-pass-1', 'role' => 'seller' ) ), 'extra password field is rejected' );
$check( true === GFVW_Account_Service::owns_order( new GFVW_Account_Test_Order( 7 ), 7 ), 'buyer owns matching order' );
$check( false === GFVW_Account_Service::owns_order( new GFVW_Account_Test_Order( 8 ), 7 ), 'foreign buyer order is rejected' );

if ( $failures ) {
	foreach ( $failures as $failure ) {
		echo "FAIL: {$failure}\n";
	}
	exit( 1 );
}

echo 'GFVW_ACCOUNT_TESTS_PASSED assertions=' . $assertions . "\n";
