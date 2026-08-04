<?php

/**
 * Deterministic private image storage checks. No WordPress installation or
 * live database is used.
 */

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/' );
}
if ( ! defined( 'GFVW_CHAT_ATTACHMENT_STORAGE_ROOT' ) ) {
	define( 'GFVW_CHAT_ATTACHMENT_STORAGE_ROOT', sys_get_temp_dir() . '/gfvw-chat-attachment-test-' . getmypid() );
}
if ( ! class_exists( 'WP_Error' ) ) {
	class WP_Error {
		private $code;
		private $data;
		public function __construct( $code, $message = '', $data = array() ) { $this->code = $code; $this->data = $data; }
		public function get_error_code() { return $this->code; }
		public function get_error_data() { return $this->data; }
	}
}
if ( ! function_exists( 'is_wp_error' ) ) {
	function is_wp_error( $value ) { return $value instanceof WP_Error; }
}
if ( ! function_exists( 'sanitize_text_field' ) ) {
	function sanitize_text_field( $value ) { return trim( strip_tags( (string) $value ) ); }
}
if ( ! function_exists( 'wp_get_image_editor' ) ) {
	class GFVW_Test_Image_Editor {
		private $source;
		public function __construct( $source ) { $this->source = $source; }
		public function set_quality( $quality ) {}
		public function save( $destination, $mime ) { return copy( $this->source, $destination ) ? array( 'path' => $destination, 'mime-type' => $mime ) : new WP_Error( 'save_failed' ); }
	}
	function wp_get_image_editor( $path ) { return new GFVW_Test_Image_Editor( $path ); }
}
require_once __DIR__ . '/../includes/class-gfvw-response-normalizer.php';
require_once __DIR__ . '/../includes/class-gfvw-chat-attachment-service.php';

$assertions = 0;
$assert = static function ( $condition, $message ) use ( &$assertions ) {
	$assertions++;
	if ( ! $condition ) {
		fwrite( STDERR, "FAIL: {$message}\n" );
		exit( 1 );
	}
};
$code = static function ( $value ) { return is_wp_error( $value ) ? $value->get_error_code() : null; };
$write_upload = static function ( $name, $bytes ) {
	$path = tempnam( sys_get_temp_dir(), 'gfvw-upload-' );
	file_put_contents( $path, $bytes );
	return array( 'name' => $name, 'tmp_name' => $path, 'error' => UPLOAD_ERR_OK, 'size' => strlen( $bytes ) );
};
$png = base64_decode( 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', true );
$jpeg = base64_decode( '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAH/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAEFAqf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/Acf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/Acf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAY/Aqf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/IV//2gAMAwEAAgADAAAAEP/EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQMBAT8QH//EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQIBAT8QH//EABQQAQAAAAAAAAAAAAAAAAAAABD/2gAIAQEAAT8QH//Z', true );
$service = new \GFVW\GFVW_Chat_Attachment_Service();
$png_result = $service->store_normalized_image( $write_upload( 'flower.png', $png ) );
$assert( is_array( $png_result ), 'tiny PNG is accepted' );
$assert( is_array( $png_result ) && 'image/png' === $png_result['mime_type'], 'PNG MIME is normalized from decoded content' );
$assert( is_array( $png_result ) && 1 === $png_result['width'] && 1 === $png_result['height'], 'PNG dimensions are stored' );
$assert( is_array( $png_result ) && preg_match( '/^[a-f0-9]{2}\/[a-f0-9]{32}\.png$/', $png_result['storage_key'] ), 'PNG storage key is random and extension-selected' );
$assert( is_array( $png_result ) && is_file( $png_result['file_path'] ), 'normalized PNG is stored privately' );
$jpeg_result = $service->store_normalized_image( $write_upload( 'flower.jpg', $jpeg ) );
$assert( is_array( $jpeg_result ), 'tiny JPEG is accepted' );
$assert( is_array( $jpeg_result ) && 'image/jpeg' === $jpeg_result['mime_type'], 'JPEG MIME is normalized from decoded content' );
$assert( is_array( $jpeg_result ) && 1 === $jpeg_result['width'] && 1 === $jpeg_result['height'], 'JPEG dimensions are stored' );
$bad = $write_upload( 'fake.jpg', 'not an image' );
$assert( 'gfvw_unsupported_image_type' === $code( $service->store_normalized_image( $bad ) ), 'fake JPEG content is rejected by MIME inspection' );
$oversized = $write_upload( 'large.png', str_repeat( 'x', 5242881 ) );
$assert( 'gfvw_image_too_large' === $code( $service->store_normalized_image( $oversized ) ), 'oversized upload is rejected before decoding' );
$empty = $write_upload( 'empty.png', '' );
$assert( 'gfvw_invalid_image' === $code( $service->store_normalized_image( $empty ) ), 'empty upload is rejected' );
$assert( is_array( $png_result ) && ! isset( $png_result['original_name'] ), 'original filename is not stored' );
$assert( is_array( $png_result ) && ! isset( $png_result['public_url'] ), 'public URL is not returned' );
$assert( is_array( $png_result ) && 1 === $png_result['width'] * $png_result['height'], 'decoded pixel count is bounded' );
$service->delete_stored_file( $png_result );
if ( is_array( $jpeg_result ) ) {
	$service->delete_stored_file( $jpeg_result );
}
@unlink( $bad['tmp_name'] );
@unlink( $oversized['tmp_name'] );
@unlink( $empty['tmp_name'] );
echo "GFVW_CHAT_ATTACHMENT_TESTS_PASSED assertions={$assertions}\n";
