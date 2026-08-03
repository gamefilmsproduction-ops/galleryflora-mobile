<?php

namespace GFVW;

defined( 'ABSPATH' ) || exit;

/**
 * Idempotent schema management for private, order-scoped chat data.
 *
 * No table is removed when the plugin is deactivated or uninstalled. The
 * schema version is recorded only after every table has been created and
 * verified successfully.
 */
final class GFVW_Chat_Schema {
	const VERSION = '1';
	const OPTION_NAME = 'gfvw_chat_schema_version';

	public static function schema_version() {
		return self::VERSION;
	}

	public static function table_suffixes() {
		return array(
			'conversations' => 'gfvw_order_conversations',
			'messages' => 'gfvw_order_messages',
			'reads' => 'gfvw_message_reads',
			'attachments' => 'gfvw_message_attachments',
		);
	}

	public static function table_names( $wpdb = null ) {
		if ( null === $wpdb ) {
			global $wpdb;
		}
		if ( ! is_object( $wpdb ) || ! isset( $wpdb->prefix ) || ! is_string( $wpdb->prefix ) || '' === $wpdb->prefix ) {
			return array();
		}

		$tables = array();
		foreach ( self::table_suffixes() as $key => $suffix ) {
			$tables[ $key ] = $wpdb->prefix . $suffix;
		}
		return $tables;
	}

	/**
	 * Return dbDelta-compatible CREATE TABLE statements for inspection/tests.
	 */
	public static function definitions( $wpdb = null ) {
		$tables = self::table_names( $wpdb );
		if ( 4 !== count( $tables ) ) {
			return array();
		}
		$collate = is_object( $wpdb ) && method_exists( $wpdb, 'get_charset_collate' ) ? $wpdb->get_charset_collate() : '';

		return array(
			'conversations' => "CREATE TABLE {$tables['conversations']} (\n"
				. "id bigint(20) unsigned NOT NULL AUTO_INCREMENT,\n"
				. "order_id bigint(20) unsigned NOT NULL,\n"
				. "buyer_user_id bigint(20) unsigned NOT NULL,\n"
				. "vendor_user_id bigint(20) unsigned NOT NULL,\n"
				. "last_message_id bigint(20) unsigned NULL DEFAULT NULL,\n"
				. "last_message_at datetime NULL DEFAULT NULL,\n"
				. "status varchar(20) NOT NULL DEFAULT 'open',\n"
				. "created_at datetime NOT NULL,\n"
				. "updated_at datetime NOT NULL,\n"
				. "PRIMARY KEY  (id),\n"
				. "UNIQUE KEY order_id (order_id),\n"
				. "KEY buyer_user_updated (buyer_user_id,updated_at),\n"
				. "KEY vendor_user_updated (vendor_user_id,updated_at)\n"
				. ") {$collate};",
			'messages' => "CREATE TABLE {$tables['messages']} (\n"
				. "id bigint(20) unsigned NOT NULL AUTO_INCREMENT,\n"
				. "conversation_id bigint(20) unsigned NOT NULL,\n"
				. "sender_user_id bigint(20) unsigned NOT NULL,\n"
				. "body longtext NOT NULL,\n"
				. "attachment_count smallint(5) unsigned NOT NULL DEFAULT 0,\n"
				. "client_nonce varchar(64) NULL DEFAULT NULL,\n"
				. "created_at datetime NOT NULL,\n"
				. "PRIMARY KEY  (id),\n"
				. "KEY conversation_id (conversation_id,id),\n"
				. "KEY conversation_created (conversation_id,created_at)\n"
				. ") {$collate};",
			'reads' => "CREATE TABLE {$tables['reads']} (\n"
				. "conversation_id bigint(20) unsigned NOT NULL,\n"
				. "user_id bigint(20) unsigned NOT NULL,\n"
				. "last_read_message_id bigint(20) unsigned NOT NULL DEFAULT 0,\n"
				. "read_at datetime NULL DEFAULT NULL,\n"
				. "UNIQUE KEY conversation_user (conversation_id,user_id)\n"
				. ") {$collate};",
			'attachments' => "CREATE TABLE {$tables['attachments']} (\n"
				. "id bigint(20) unsigned NOT NULL AUTO_INCREMENT,\n"
				. "message_id bigint(20) unsigned NOT NULL,\n"
				. "storage_key varchar(191) NOT NULL,\n"
				. "mime_type varchar(100) NOT NULL,\n"
				. "byte_size bigint(20) unsigned NOT NULL,\n"
				. "checksum_sha256 char(64) NOT NULL,\n"
				. "width int(10) unsigned NULL DEFAULT NULL,\n"
				. "height int(10) unsigned NULL DEFAULT NULL,\n"
				. "created_at datetime NOT NULL,\n"
				. "PRIMARY KEY  (id),\n"
				. "KEY message_id (message_id),\n"
				. "UNIQUE KEY storage_key (storage_key)\n"
				. ") {$collate};",
		);
	}

	public static function maybe_migrate() {
		if ( ! function_exists( 'get_option' ) ) {
			return false;
		}
		$installed = get_option( self::OPTION_NAME, '' );
		if ( (string) $installed === self::VERSION ) {
			return self::is_ready();
		}
		return self::migrate();
	}

	public static function migrate() {
		if ( ! function_exists( 'get_option' ) || ! function_exists( 'update_option' ) ) {
			return false;
		}
		global $wpdb;
		$definitions = self::definitions( $wpdb );
		if ( 4 !== count( $definitions ) ) {
			return false;
		}

		$upgrade_file = defined( 'ABSPATH' ) ? ABSPATH . 'wp-admin/includes/upgrade.php' : '';
		if ( $upgrade_file && file_exists( $upgrade_file ) ) {
			require_once $upgrade_file;
		}
		if ( ! function_exists( 'dbDelta' ) ) {
			return false;
		}

		try {
			foreach ( $definitions as $sql ) {
				dbDelta( $sql );
			}
			if ( ! self::tables_exist( $wpdb ) ) {
				return false;
			}
			update_option( self::OPTION_NAME, self::VERSION, false );
			return (string) get_option( self::OPTION_NAME, '' ) === self::VERSION;
		} catch ( \Throwable $error ) {
			return false;
		}
	}

	public static function is_ready() {
		if ( ! function_exists( 'get_option' ) ) {
			return false;
		}
		if ( (string) get_option( self::OPTION_NAME, '' ) !== self::VERSION ) {
			return false;
		}
		global $wpdb;
		return self::tables_exist( $wpdb );
	}

	public static function tables_exist( $wpdb = null ) {
		$tables = self::table_names( $wpdb );
		if ( 4 !== count( $tables ) || ! is_object( $wpdb ) || ! method_exists( $wpdb, 'get_var' ) || ! method_exists( $wpdb, 'prepare' ) ) {
			return false;
		}
		foreach ( $tables as $table ) {
			$found = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) );
			if ( $found !== $table ) {
				return false;
			}
		}
		return true;
	}
}
