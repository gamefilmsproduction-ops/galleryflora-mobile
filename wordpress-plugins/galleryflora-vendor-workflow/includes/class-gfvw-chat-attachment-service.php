<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

/**
 * Private image normalization and storage for order chat attachments.
 *
 * Files are written outside ABSPATH and are never exposed as public URLs.
 */
final class GFVW_Chat_Attachment_Service {
	const MAX_BYTES = 5242880;
	const MAX_WIDTH = 4096;
	const MAX_HEIGHT = 4096;
	const MAX_PIXELS = 16777216;

	public function store_normalized_image( $file ) {
		$validated = $this->validate_upload( $file );
		if ( is_wp_error( $validated ) ) {
			return $validated;
		}
		$root = $this->storage_root();
		if ( is_wp_error( $root ) ) {
			return $root;
		}
		try {
			$key = bin2hex( random_bytes( 16 ) );
		} catch ( \Throwable $error ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat storage is unavailable.', 503 );
		}
		$partition = substr( $key, 0, 2 );
		$directory = $root . DIRECTORY_SEPARATOR . $partition;
		if ( ! $this->make_directory( $directory ) ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat storage is unavailable.', 503 );
		}
		$extension = $this->extension_for_mime( $validated['mime_type'] );
		$temporary = $directory . DIRECTORY_SEPARATOR . '.tmp-' . $key . '.' . $extension;
		$normalized_path = $temporary;
		$storage_key = $partition . '/' . $key . '.' . $extension;
		$final_path = $directory . DIRECTORY_SEPARATOR . $key . '.' . $extension;
		try {
			if ( ! function_exists( 'wp_get_image_editor' ) ) {
				return $this->error( 'gfvw_invalid_image', 'The image could not be decoded.', 400 );
			}
			$editor = wp_get_image_editor( $validated['tmp_name'] );
			if ( is_wp_error( $editor ) || ! is_object( $editor ) ) {
				return $this->error( 'gfvw_invalid_image', 'The image could not be decoded.', 400 );
			}
			if ( method_exists( $editor, 'set_quality' ) ) {
				$editor->set_quality( 88 );
			}
			$saved = $editor->save( $temporary, $validated['mime_type'] );
			$saved_path = is_array( $saved ) && isset( $saved['path'] ) && is_string( $saved['path'] ) ? $saved['path'] : '';
			if ( '' !== $saved_path && $this->path_inside( $saved_path, $directory ) ) {
				$normalized_path = $saved_path;
			}
			if ( is_wp_error( $saved ) || ! is_array( $saved ) || ! isset( $saved['path'], $saved['mime-type'] ) || ! is_string( $saved['path'] ) || (string) $saved['mime-type'] !== $validated['mime_type'] || basename( $saved['path'] ) !== basename( $temporary ) || ! $this->path_inside( $saved['path'], $directory ) || ! file_exists( $saved['path'] ) ) {
				return $this->error( 'gfvw_invalid_image', 'The image could not be normalized.', 400 );
			}
			$normalized_path = $saved['path'];
			$normalized = @getimagesize( $normalized_path );
			if ( ! is_array( $normalized ) || empty( $normalized[0] ) || empty( $normalized[1] ) || (int) $normalized[0] > self::MAX_WIDTH || (int) $normalized[1] > self::MAX_HEIGHT || (int) $normalized[0] * (int) $normalized[1] > self::MAX_PIXELS ) {
				return $this->error( 'gfvw_image_dimensions_invalid', 'The image dimensions are invalid.', 400 );
			}
			$normalized_mime = isset( $normalized['mime'] ) ? (string) $normalized['mime'] : $validated['mime_type'];
			if ( ! in_array( $normalized_mime, array( 'image/jpeg', 'image/png', 'image/webp' ), true ) || $normalized_mime !== $validated['mime_type'] ) {
				return $this->error( 'gfvw_unsupported_image_type', 'This image type is not supported.', 400 );
			}
			if ( ! @rename( $normalized_path, $final_path ) ) {
				return $this->error( 'gfvw_chat_unavailable', 'Chat storage is unavailable.', 503 );
			}
			@chmod( $final_path, 0600 );
			$size = @filesize( $final_path );
			$checksum = @hash_file( 'sha256', $final_path );
			if ( false === $size || false === $checksum || (int) $size < 1 || ! is_string( $checksum ) ) {
				@unlink( $final_path );
				return $this->error( 'gfvw_chat_unavailable', 'Chat storage is unavailable.', 503 );
			}
			return array(
				'file_path' => $final_path,
				'storage_key' => $storage_key,
				'mime_type' => $normalized_mime,
				'byte_size' => (int) $size,
				'checksum_sha256' => strtolower( $checksum ),
				'width' => (int) $normalized[0],
				'height' => (int) $normalized[1],
			);
		} finally {
			if ( file_exists( $temporary ) ) {
				@unlink( $temporary );
			}
			if ( $normalized_path !== $temporary && file_exists( $normalized_path ) ) {
				@unlink( $normalized_path );
			}
		}
	}

	public function delete_stored_file( $metadata ) {
		if ( is_array( $metadata ) && isset( $metadata['file_path'] ) && is_string( $metadata['file_path'] ) ) {
			$root = $this->storage_root();
			if ( ! is_wp_error( $root ) && $this->path_inside( $metadata['file_path'], $root ) ) {
				@unlink( $metadata['file_path'] );
			}
		}
	}

	public function get_private_attachment( $repository, $conversation_id, $attachment_id, $user_id ) {
		$attachment = $repository->find_attachment_for_user( $conversation_id, $attachment_id, $user_id );
		if ( is_wp_error( $attachment ) || ! is_array( $attachment ) ) {
			return $this->not_found();
		}
		$root = $this->storage_root();
		if ( is_wp_error( $root ) || ! isset( $attachment['storage_key'] ) || ! preg_match( '/^[a-f0-9]{2}\/[a-f0-9]{32}\.(jpg|png|webp)$/D', (string) $attachment['storage_key'] ) ) {
			return $this->not_found();
		}
		$path = $root . DIRECTORY_SEPARATOR . str_replace( '/', DIRECTORY_SEPARATOR, (string) $attachment['storage_key'] );
		if ( ! $this->path_inside( $path, $root ) || ! is_file( $path ) || ! is_readable( $path ) ) {
			return $this->not_found();
		}
		$size = @filesize( $path );
		$checksum = @hash_file( 'sha256', $path );
		if ( false === $size || (int) $size !== (int) $attachment['byte_size'] || ! is_string( $checksum ) || ! hash_equals( strtolower( (string) $attachment['checksum_sha256'] ), strtolower( $checksum ) ) ) {
			return $this->not_found();
		}
		$dimensions = @getimagesize( $path );
		if ( ! is_array( $dimensions ) || (int) $dimensions[0] !== (int) $attachment['width'] || (int) $dimensions[1] !== (int) $attachment['height'] ) {
			return $this->not_found();
		}
		return array(
			'file_path' => $path,
			'mime_type' => (string) $attachment['mime_type'],
			'byte_size' => (int) $size,
			'attachment_id' => (int) $attachment['id'],
		);
	}

	private function validate_upload( $file ) {
		if ( ! is_array( $file ) || isset( $file['name'] ) && is_array( $file['name'] ) || ! isset( $file['tmp_name'], $file['error'], $file['size'] ) || UPLOAD_ERR_OK !== (int) $file['error'] || ! is_string( $file['tmp_name'] ) || ! is_file( $file['tmp_name'] ) ) {
			return $this->error( 'gfvw_invalid_image', 'An image upload is required.', 400 );
		}
		$size = (int) $file['size'];
		if ( $size < 1 ) {
			return $this->error( 'gfvw_invalid_image', 'An image upload is required.', 400 );
		}
		if ( $size > self::MAX_BYTES ) {
			return $this->error( 'gfvw_image_too_large', 'The image is too large.', 413 );
		}
		$mime = false;
		if ( function_exists( 'finfo_open' ) ) {
			$finfo = finfo_open( FILEINFO_MIME_TYPE );
			$mime = $finfo ? finfo_file( $finfo, $file['tmp_name'] ) : false;
			if ( $finfo ) {
				finfo_close( $finfo );
			}
		}
		if ( ! is_string( $mime ) || '' === $mime ) {
			return $this->error( 'gfvw_unsupported_image_type', 'This image type is not supported.', 400 );
		}
		$allowed = array( 'image/jpeg', 'image/png', 'image/webp' );
		if ( ! in_array( $mime, $allowed, true ) ) {
			return $this->error( 'gfvw_unsupported_image_type', 'This image type is not supported.', 400 );
		}
		$dimensions = @getimagesize( $file['tmp_name'] );
		if ( ! is_array( $dimensions ) || empty( $dimensions[0] ) || empty( $dimensions[1] ) ) {
			return $this->error( 'gfvw_invalid_image', 'The image could not be decoded.', 400 );
		}
		if ( (int) $dimensions[0] > self::MAX_WIDTH || (int) $dimensions[1] > self::MAX_HEIGHT || (int) $dimensions[0] * (int) $dimensions[1] > self::MAX_PIXELS ) {
			return $this->error( 'gfvw_image_dimensions_invalid', 'The image dimensions are invalid.', 400 );
		}
		return array( 'tmp_name' => $file['tmp_name'], 'mime_type' => $mime );
	}

	private function storage_root() {
		$default = dirname( ABSPATH ) . '/private_html/galleryflora-chat-attachments';
		$root = defined( 'GFVW_CHAT_ATTACHMENT_STORAGE_ROOT' ) ? GFVW_CHAT_ATTACHMENT_STORAGE_ROOT : $default;
		if ( function_exists( 'apply_filters' ) ) {
			$root = apply_filters( 'gfvw_chat_attachment_storage_root', $root );
		}
		if ( ! is_string( $root ) || '' === trim( $root ) ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat storage is unavailable.', 503 );
		}
		$root = rtrim( str_replace( '\\', '/', $root ), '/' );
		$abspath = rtrim( str_replace( '\\', '/', (string) realpath( ABSPATH ) ), '/' );
		if ( '' !== $abspath && ( $root === $abspath || 0 === strpos( $root . '/', $abspath . '/' ) ) ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat storage is unavailable.', 503 );
		}
		if ( file_exists( $root ) && is_link( $root ) ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat storage is unavailable.', 503 );
		}
		if ( ! file_exists( $root ) && ! @mkdir( $root, 0700, true ) && ! is_dir( $root ) ) {
			return $this->error( 'gfvw_chat_unavailable', 'Chat storage is unavailable.', 503 );
		}
		@chmod( $root, 0700 );
		return $root;
	}

	private function make_directory( $directory ) {
		if ( file_exists( $directory ) && is_link( $directory ) ) {
			return false;
		}
		if ( ! file_exists( $directory ) && ! @mkdir( $directory, 0700, true ) && ! is_dir( $directory ) ) {
			return false;
		}
		@chmod( $directory, 0700 );
		return true;
	}

	private function extension_for_mime( $mime ) {
		return 'image/png' === $mime ? 'png' : ( 'image/webp' === $mime ? 'webp' : 'jpg' );
	}

	private function path_inside( $path, $root ) {
		$path = rtrim( str_replace( '\\', '/', $path ), '/' );
		$root = rtrim( str_replace( '\\', '/', $root ), '/' );
		return $path !== $root && 0 === strpos( $path . '/', $root . '/' );
	}

	private function not_found() {
		return $this->error( 'gfvw_chat_not_found', 'Chat attachment was not found.', 404 );
	}

	private function error( $code, $message, $status ) {
		return GFVW_Response_Normalizer::error( $code, $message, $status );
	}
}
