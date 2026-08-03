<?php

/**
 * Deterministic route-registration checks for the buyer account API.
 *
 * This test intentionally stubs only the WordPress registration primitives it
 * needs; callbacks are not executed, so no WordPress data is accessed.
 */

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/' );
}

if ( ! class_exists( 'WP_REST_Server' ) ) {
	class WP_REST_Server {
		const READABLE = 'GET';
		const CREATABLE = 'POST';
		const EDITABLE = 'POST, PUT, PATCH';
	}
}

if ( ! function_exists( 'register_rest_route' ) ) {
	function register_rest_route( $namespace, $route, $args ) {
		$GLOBALS['gfvw_route_registry'][ $namespace . $route ] = $args;
	}
}

require_once __DIR__ . '/../includes/class-gfvw-rest-controller.php';

$assertions = 0;
$assert = static function ( $condition, $message ) use ( &$assertions ) {
	$assertions++;
	if ( ! $condition ) {
		fwrite( STDERR, "FAIL: {$message}\n" );
		exit( 1 );
	}
};

$is_list = static function ( $value ) {
	if ( ! is_array( $value ) ) {
		return false;
	}
	$expected = 0;
	foreach ( array_keys( $value ) as $key ) {
		if ( $key !== $expected++ ) {
			return false;
		}
	}
	return true;
};

$methods_for = static function ( $definition ) {
	$methods = isset( $definition['methods'] ) ? $definition['methods'] : array();
	if ( is_string( $methods ) ) {
		return array_filter( array_map( 'trim', explode( ',', $methods ) ) );
	}
	return (array) $methods;
};

\GFVW\GFVW_REST_Controller::register_routes();
$routes = isset( $GLOBALS['gfvw_route_registry'] ) ? $GLOBALS['gfvw_route_registry'] : array();

$assert( isset( $routes['galleryflora/v1/account/orders'] ), 'account orders list route is registered' );
$assert( $methods_for( $routes['galleryflora/v1/account/orders'] ) === array( 'GET' ), 'account orders list is GET-only' );
$assert( isset( $routes['galleryflora/v1/account/orders/(?P<id>[0-9]+)'] ), 'account order detail route is registered' );
$assert( $methods_for( $routes['galleryflora/v1/account/orders/(?P<id>[0-9]+)'] ) === array( 'GET' ), 'account order detail is GET-only' );

$addresses = $routes['galleryflora/v1/account/addresses'] ?? null;
$assert( is_array( $addresses ), 'account addresses route is registered' );
$assert( $is_list( $addresses ) && count( $addresses ) === 2, 'account addresses has separate readable and editable definitions' );
$address_methods = array();
foreach ( $addresses as $definition ) {
	$address_methods = array_merge( $address_methods, $methods_for( $definition ) );
}
$assert( in_array( 'GET', $address_methods, true ), 'account addresses supports GET' );
$assert( in_array( 'POST', $address_methods, true ), 'account addresses supports POST' );
$assert( in_array( 'PUT', $address_methods, true ), 'account addresses supports PUT' );
$assert( in_array( 'PATCH', $address_methods, true ), 'account addresses supports PATCH' );

$profile = $routes['galleryflora/v1/account/profile'] ?? null;
$assert( is_array( $profile ), 'account profile route is registered' );
$assert( $is_list( $profile ) && count( $profile ) === 2, 'account profile has separate readable and editable definitions' );
$profile_methods = array();
foreach ( $profile as $definition ) {
	$profile_methods = array_merge( $profile_methods, $methods_for( $definition ) );
}
$assert( in_array( 'GET', $profile_methods, true ), 'account profile supports GET' );
$assert( in_array( 'POST', $profile_methods, true ), 'account profile supports POST' );
$assert( in_array( 'PUT', $profile_methods, true ), 'account profile supports PUT' );
$assert( in_array( 'PATCH', $profile_methods, true ), 'account profile supports PATCH' );

$password = $routes['galleryflora/v1/account/password'] ?? array();
$password_methods = $methods_for( $password );
$assert( in_array( 'POST', $password_methods, true ), 'account password supports POST' );
$assert( ! in_array( 'GET', $password_methods, true ), 'account password does not support GET' );
$assert( ! isset( $addresses['methods'] ), 'account addresses has no literal top-level editable method key' );
$assert( ! isset( $profile['methods'] ), 'account profile has no literal top-level editable method key' );

$assert( isset( $routes['galleryflora/v1/vendor/orders'] ), 'vendor orders route remains registered' );
$assert( $methods_for( $routes['galleryflora/v1/vendor/orders'] ) === array( 'GET' ), 'vendor orders remains GET-only' );
$assert( isset( $routes['galleryflora/v1/vendor/products'] ), 'vendor products route remains registered' );
$assert( isset( $routes['galleryflora/v1/vendor/products/(?P<id>[0-9]+)/availability'] ), 'vendor availability route remains registered' );
$assert( isset( $routes['galleryflora/v1/vendor/orders/(?P<id>[0-9]+)/transition'] ), 'vendor transition route remains registered' );

echo "GFVW_ACCOUNT_ROUTE_TESTS_PASSED assertions={$assertions}\n";
