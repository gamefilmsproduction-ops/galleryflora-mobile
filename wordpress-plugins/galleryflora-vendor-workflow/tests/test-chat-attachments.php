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
		public static $save_mode = 'success';
		private $source;
		public function __construct( $source ) { $this->source = $source; }
		public function set_quality( $quality ) {}
		public function save( $destination, $mime ) {
			if ( 'wrong_path_after_write' === self::$save_mode ) {
				$wrong_destination = $destination . '.extra';
				if ( ! copy( $this->source, $wrong_destination ) ) {
					return new WP_Error( 'save_failed' );
				}
				$dimensions = @getimagesize( $wrong_destination );
				return array( 'path' => $wrong_destination, 'file' => basename( $wrong_destination ), 'width' => (int) $dimensions[0], 'height' => (int) $dimensions[1], 'mime-type' => $mime, 'filesize' => (int) filesize( $wrong_destination ) );
			}
			if ( ! copy( $this->source, $destination ) ) {
				return new WP_Error( 'save_failed' );
			}
			if ( 'wp_error_after_write' === self::$save_mode ) {
				return new WP_Error( 'save_failed_after_write' );
			}
			$dimensions = @getimagesize( $destination );
			return array( 'path' => $destination, 'file' => basename( $destination ), 'width' => (int) $dimensions[0], 'height' => (int) $dimensions[1], 'mime-type' => $mime, 'filesize' => (int) filesize( $destination ) );
		}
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
$png = base64_decode( 'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAL0lEQVR4AaXBAQEAIAyAME4UwxnOkj4E25x3P4FEEkkkkUQSSSSRRBJJJJFEEkm0JgMCURYgt6YAAAAASUVORK5CYII=', true );
$jpeg = base64_decode( '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAH/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAEFAqf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/Acf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/Acf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAY/Aqf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/IV//2gAMAwEAAgADAAAAEP/EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQMBAT8QH//EABQRAQAAAAAAAAAAAAAAAAAAABD/2gAIAQIBAT8QH//EABQQAQAAAAAAAAAAAAAAAAAAABD/2gAIAQEAAT8QH//Z', true );
$service = new \GFVW\GFVW_Chat_Attachment_Service();
$png_upload = $write_upload( 'flower.png', $png );
$finfo = finfo_open( FILEINFO_MIME_TYPE );
$assert( false !== $finfo && 'image/png' === finfo_file( $finfo, $png_upload['tmp_name'] ), 'standard PNG is detected as image/png' );
if ( $finfo ) {
	finfo_close( $finfo );
}
$png_dimensions = @getimagesize( $png_upload['tmp_name'] );
$assert( is_array( $png_dimensions ) && 16 === (int) $png_dimensions[0] && 16 === (int) $png_dimensions[1], 'standard PNG dimensions are decoded' );
$png_editor = wp_get_image_editor( $png_upload['tmp_name'] );
$png_editor_path = sys_get_temp_dir() . '/gfvw-editor-' . bin2hex( random_bytes( 8 ) ) . '.png';
$png_editor_saved = $png_editor->save( $png_editor_path, 'image/png' );
$assert( is_array( $png_editor_saved ) && isset( $png_editor_saved['path'], $png_editor_saved['file'], $png_editor_saved['width'], $png_editor_saved['height'], $png_editor_saved['mime-type'], $png_editor_saved['filesize'] ), 'image editor save uses WordPress metadata keys' );
$assert( is_array( $png_editor_saved ) && 'image/png' === $png_editor_saved['mime-type'] && 16 === (int) $png_editor_saved['width'] && 16 === (int) $png_editor_saved['height'] && is_file( $png_editor_saved['path'] ), 'image editor saves a valid PNG' );
@unlink( $png_editor_path );
$png_result = $service->store_normalized_image( $png_upload );
$assert( is_array( $png_result ), 'standard 16x16 PNG is accepted' );
$assert( is_array( $png_result ) && 'image/png' === $png_result['mime_type'], 'PNG MIME is normalized from decoded content' );
$assert( is_array( $png_result ) && 16 === $png_result['width'] && 16 === $png_result['height'], 'PNG dimensions are stored' );
$assert( is_array( $png_result ) && preg_match( '/^[a-f0-9]{2}\/[a-f0-9]{32}\.png$/', $png_result['storage_key'] ), 'PNG storage key is random and extension-selected' );
$assert( is_array( $png_result ) && is_file( $png_result['file_path'] ), 'normalized PNG is stored privately' );
GFVW_Test_Image_Editor::$save_mode = 'wp_error_after_write';
$failed_normalization = $service->store_normalized_image( $png_upload );
GFVW_Test_Image_Editor::$save_mode = 'success';
$assert( 'gfvw_invalid_image' === $code( $failed_normalization ), 'save failure after writing is rejected' );
$temporary_files_after_failed_save = array();
if ( is_dir( GFVW_CHAT_ATTACHMENT_STORAGE_ROOT ) ) {
	$temporary_iterator = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( GFVW_CHAT_ATTACHMENT_STORAGE_ROOT, FilesystemIterator::SKIP_DOTS ) );
	foreach ( $temporary_iterator as $temporary_file ) {
		if ( $temporary_file->isFile() && preg_match( '/\.tmp-[a-f0-9]{32}\.(jpg|png|webp)$/', $temporary_file->getFilename() ) ) {
			$temporary_files_after_failed_save[] = $temporary_file->getPathname();
		}
	}
}
$assert( 0 === count( $temporary_files_after_failed_save ), 'failed normalization removes the actual temporary file' );
GFVW_Test_Image_Editor::$save_mode = 'wrong_path_after_write';
$wrong_path_normalization = $service->store_normalized_image( $png_upload );
GFVW_Test_Image_Editor::$save_mode = 'success';
$assert( 'gfvw_invalid_image' === $code( $wrong_path_normalization ), 'unexpected save path is rejected' );
$orphan_files_after_wrong_path = array();
if ( is_dir( GFVW_CHAT_ATTACHMENT_STORAGE_ROOT ) ) {
	$orphan_iterator = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( GFVW_CHAT_ATTACHMENT_STORAGE_ROOT, FilesystemIterator::SKIP_DOTS ) );
	foreach ( $orphan_iterator as $orphan_file ) {
		if ( $orphan_file->isFile() && preg_match( '/^\.tmp-[a-f0-9]{32}/', $orphan_file->getFilename() ) ) {
			$orphan_files_after_wrong_path[] = $orphan_file->getPathname();
		}
	}
}
$assert( 0 === count( $orphan_files_after_wrong_path ), 'unexpected save path is cleaned' );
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
$assert( is_array( $png_result ) && 256 === $png_result['width'] * $png_result['height'], 'decoded pixel count is bounded' );
$service->delete_stored_file( $png_result );
if ( is_array( $jpeg_result ) ) {
	$service->delete_stored_file( $jpeg_result );
}
@unlink( $bad['tmp_name'] );
@unlink( $oversized['tmp_name'] );
@unlink( $empty['tmp_name'] );
echo "GFVW_CHAT_ATTACHMENT_TESTS_PASSED assertions={$assertions}\n";
