<?php

define( 'ABSPATH', __DIR__ );

function absint( $value ) { return abs( (int) $value ); }
function sanitize_key( $value ) { return strtolower( preg_replace( '/[^a-z0-9_\-]/', '', (string) $value ) ); }
function sanitize_text_field( $value ) { return trim( strip_tags( (string) $value ) ); }
function esc_url_raw( $value ) { return (string) $value; }
function get_woocommerce_currency() { return 'EUR'; }
function wp_get_attachment_image_url( $id, $size ) { return $id ? 'https://example.test/product.jpg' : false; }
function wc_delete_product_transients( $id ) { $GLOBALS['gfvw_transients_deleted'][] = (int) $id; }
function get_post_field( $field, $id ) { return 'post_author' === $field ? (int) ( $GLOBALS['gfvw_posts'][ $id ]['author'] ?? 0 ) : ''; }
function get_post_status( $id ) { return (string) ( $GLOBALS['gfvw_posts'][ $id ]['status'] ?? '' ); }
function wp_update_post( $data, $return_error = false ) {
	$id = (int) ( $data['ID'] ?? 0 );
	if ( ! isset( $GLOBALS['gfvw_posts'][ $id ] ) ) return new WP_Error( 'missing', 'Missing post.' );
	$GLOBALS['gfvw_posts'][ $id ]['status'] = $data['post_status'] ?? $GLOBALS['gfvw_posts'][ $id ]['status'];
	return $id;
}
function wc_get_product( $id ) { return $GLOBALS['gfvw_products'][ (int) $id ] ?? null; }
function dokan_is_user_seller( $id ) { return 66 === (int) $id; }

final class WP_Error {
	public $code;
	public $data;
	public function __construct( $code, $message, $data = array() ) { $this->code = $code; $this->data = $data; }
}
function is_wp_error( $value ) { return $value instanceof WP_Error; }

final class GFVW_Test_Product {
	private $id;
	private $meta = array();
	public function __construct( $id ) { $this->id = $id; }
	public function get_id() { return $this->id; }
	public function get_meta( $key, $single = true ) { return $this->meta[ $key ] ?? ''; }
	public function update_meta_data( $key, $value ) { $this->meta[ $key ] = $value; }
	public function delete_meta_data( $key ) { unset( $this->meta[ $key ] ); }
	public function save() {}
	public function get_name() { return 'Test rose'; }
	public function get_image_id() { return 1; }
	public function get_price() { return '0.20'; }
	public function get_stock_status() { return 'instock'; }
	public function get_stock_quantity() { return 50; }
}

require_once dirname( __DIR__ ) . '/includes/class-gfvw-response-normalizer.php';
require_once dirname( __DIR__ ) . '/includes/class-gfvw-product-service.php';

$GLOBALS['gfvw_posts'] = array( 123 => array( 'author' => 66, 'status' => 'publish' ), 124 => array( 'author' => 99, 'status' => 'publish' ), 125 => array( 'author' => 66, 'status' => 'pending' ), 126 => array( 'author' => 66, 'status' => 'draft' ) );
$GLOBALS['gfvw_products'] = array( 123 => new GFVW_Test_Product( 123 ), 124 => new GFVW_Test_Product( 124 ), 125 => new GFVW_Test_Product( 125 ), 126 => new GFVW_Test_Product( 126 ) );
$GLOBALS['gfvw_transients_deleted'] = array();
$service = new GFVW\GFVW_Product_Service();
$assertions = 0;
$failures = array();
$check = function ( $condition, $label ) use ( &$assertions, &$failures ) { $assertions++; if ( ! $condition ) $failures[] = $label; };

$check( $service->dependencies_available(), 'dependencies are detected' );
$check( $service->is_vendor_user( 66 ), 'vendor role is required' );
$check( ! $service->is_vendor_user( 99 ), 'buyer is not a vendor' );
$disabled = $service->set_availability( 123, 66, false );
$check( ! is_wp_error( $disabled ) && false === $disabled['enabled'], 'owned published product can be disabled' );
$check( 'draft' === get_post_status( 123 ), 'disabled product is removed from published catalog' );
$check( '1' === $GLOBALS['gfvw_products'][123]->get_meta( GFVW\GFVW_Product_Service::DISABLED_META, true ), 'disabled marker is recorded' );
$check( 50 === $GLOBALS['gfvw_products'][123]->get_stock_quantity(), 'stock quantity is unchanged' );
$check( '0.20' === $GLOBALS['gfvw_products'][123]->get_price(), 'price is unchanged' );
$check( ! is_wp_error( $service->set_availability( 123, 66, false ) ), 'disabling is idempotent' );
$enabled = $service->set_availability( 123, 66, true );
$check( ! is_wp_error( $enabled ) && true === $enabled['enabled'], 'GFVW-disabled product can be re-enabled' );
$check( 'publish' === get_post_status( 123 ), 're-enabled product is published only from recorded publish state' );
$foreign = $service->set_availability( 124, 66, false );
$check( is_wp_error( $foreign ) && 404 === $foreign->data['status'], 'foreign product is hidden with 404' );
$check( is_wp_error( $service->set_availability( 125, 66, false ) ) && 409 === $service->set_availability( 125, 66, false )->data['status'], 'pending product cannot be disabled' );
$check( is_wp_error( $service->set_availability( 126, 66, true ) ) && 409 === $service->set_availability( 126, 66, true )->data['status'], 'ordinary draft cannot be published' );
$check( count( $GLOBALS['gfvw_transients_deleted'] ) >= 2, 'product caches are cleared after transitions' );

if ( $failures ) {
	echo 'GFVW_PRODUCT_TESTS_FAILED assertions=' . $assertions . ' failures=' . implode( '|', $failures ) . PHP_EOL;
	exit( 1 );
}
echo 'GFVW_PRODUCT_TESTS_PASSED assertions=' . $assertions . PHP_EOL;
