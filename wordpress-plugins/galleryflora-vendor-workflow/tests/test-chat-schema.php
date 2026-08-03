<?php

/**
 * Deterministic schema contract checks. This test does not connect to a
 * WordPress database and does not create real tables.
 */

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/' );
}
if ( ! defined( 'ARRAY_A' ) ) {
	define( 'ARRAY_A', 'ARRAY_A' );
}

class GFVW_Test_Schema_DB {
	public $prefix = 'wp_test_';
	public $existing = array();
	public $insert_id = 0;

	public function get_charset_collate() {
		return 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci';
	}

	public function prepare( $query, ...$args ) {
		foreach ( $args as $arg ) {
			$replacement = is_int( $arg ) || is_float( $arg ) ? (string) (int) $arg : "'" . addslashes( (string) $arg ) . "'";
			$query = preg_replace( '/%[ds]/', $replacement, $query, 1 );
		}
		return $query;
	}

	public function get_var( $query ) {
		if ( preg_match( "/SHOW TABLES LIKE '([^']+)'/", $query, $matches ) ) {
			return in_array( $matches[1], $this->existing, true ) ? $matches[1] : null;
		}
		return null;
	}
}

$GLOBALS['wpdb'] = new GFVW_Test_Schema_DB();
$GLOBALS['gfvw_schema_option'] = '';
$GLOBALS['gfvw_schema_calls'] = 0;
$GLOBALS['gfvw_schema_failure'] = false;

function get_option( $name, $default = false ) {
	return 'gfvw_chat_schema_version' === $name ? $GLOBALS['gfvw_schema_option'] : $default;
}

function update_option( $name, $value, $autoload = null ) {
	if ( 'gfvw_chat_schema_version' === $name ) {
		$GLOBALS['gfvw_schema_option'] = (string) $value;
	}
	return true;
}

function dbDelta( $sql ) {
	$GLOBALS['gfvw_schema_calls']++;
	if ( $GLOBALS['gfvw_schema_failure'] ) {
		return false;
	}
	if ( preg_match( '/CREATE TABLE\s+([^\s(]+)/i', $sql, $matches ) ) {
		$GLOBALS['wpdb']->existing[] = $matches[1];
	}
	return array( 'created' => true );
}

require_once __DIR__ . '/../includes/class-gfvw-chat-schema.php';

$assertions = 0;
$assert = static function ( $condition, $message ) use ( &$assertions ) {
	$assertions++;
	if ( ! $condition ) {
		fwrite( STDERR, "FAIL: {$message}\n" );
		exit( 1 );
	}
};

$suffixes = \GFVW\GFVW_Chat_Schema::table_suffixes();
$tables = \GFVW\GFVW_Chat_Schema::table_names( $GLOBALS['wpdb'] );
$definitions = \GFVW\GFVW_Chat_Schema::definitions( $GLOBALS['wpdb'] );

$assert( 4 === count( $suffixes ), 'four chat table suffixes exist' );
$assert( 'gfvw_order_conversations' === $suffixes['conversations'], 'conversation suffix is exact' );
$assert( 'gfvw_order_messages' === $suffixes['messages'], 'message suffix is exact' );
$assert( 'gfvw_message_reads' === $suffixes['reads'], 'read suffix is exact' );
$assert( 'gfvw_message_attachments' === $suffixes['attachments'], 'attachment suffix is exact' );
$assert( 'wp_test_gfvw_order_conversations' === $tables['conversations'], 'active prefix applies to conversations' );
$assert( 'wp_test_gfvw_order_messages' === $tables['messages'], 'active prefix applies to messages' );
$assert( 'wp_test_gfvw_message_reads' === $tables['reads'], 'active prefix applies to reads' );
$assert( 'wp_test_gfvw_message_attachments' === $tables['attachments'], 'active prefix applies to attachments' );
$assert( 4 === count( $definitions ), 'four CREATE TABLE definitions exist' );

$conversation_sql = $definitions['conversations'];
$assert( false !== strpos( $conversation_sql, 'id bigint(20) unsigned NOT NULL AUTO_INCREMENT' ), 'conversation primary id exists' );
$assert( false !== strpos( $conversation_sql, 'order_id bigint(20) unsigned NOT NULL' ), 'conversation order id exists' );
$assert( false !== strpos( $conversation_sql, 'buyer_user_id bigint(20) unsigned NOT NULL' ), 'conversation buyer id exists' );
$assert( false !== strpos( $conversation_sql, 'vendor_user_id bigint(20) unsigned NOT NULL' ), 'conversation vendor id exists' );
$assert( false !== strpos( $conversation_sql, 'UNIQUE KEY order_id (order_id)' ), 'conversation order id is unique' );
$assert( false !== strpos( $conversation_sql, 'KEY buyer_user_updated (buyer_user_id,updated_at)' ), 'buyer participant index exists' );
$assert( false !== strpos( $conversation_sql, 'KEY vendor_user_updated (vendor_user_id,updated_at)' ), 'vendor participant index exists' );

$message_sql = $definitions['messages'];
$assert( false !== strpos( $message_sql, 'conversation_id bigint(20) unsigned NOT NULL' ), 'message conversation id exists' );
$assert( false !== strpos( $message_sql, 'sender_user_id bigint(20) unsigned NOT NULL' ), 'message sender id exists' );
$assert( false !== strpos( $message_sql, 'body longtext NOT NULL' ), 'message body exists' );
$assert( false !== strpos( $message_sql, 'client_nonce varchar(64)' ), 'client nonce exists' );
$assert( false !== strpos( $message_sql, 'KEY conversation_id (conversation_id,id)' ), 'message cursor index exists' );
$assert( false !== strpos( $message_sql, 'KEY conversation_created (conversation_id,created_at)' ), 'message created index exists' );

$read_sql = $definitions['reads'];
$assert( false !== strpos( $read_sql, 'last_read_message_id bigint(20) unsigned NOT NULL DEFAULT 0' ), 'read cursor exists' );
$assert( false !== strpos( $read_sql, 'UNIQUE KEY conversation_user (conversation_id,user_id)' ), 'read cursor uniqueness exists' );

$attachment_sql = $definitions['attachments'];
$assert( false !== strpos( $attachment_sql, 'storage_key varchar(191) NOT NULL' ), 'storage key exists' );
$assert( false !== strpos( $attachment_sql, 'mime_type varchar(100) NOT NULL' ) && false !== strpos( $attachment_sql, 'byte_size bigint(20) unsigned NOT NULL' ) && false !== strpos( $attachment_sql, 'checksum_sha256 char(64) NOT NULL' ), 'attachment metadata exists' );
$assert( false !== strpos( $attachment_sql, 'width int(10) unsigned' ) && false !== strpos( $attachment_sql, 'height int(10) unsigned' ), 'attachment dimensions exist' );
$assert( false !== strpos( $attachment_sql, 'KEY message_id (message_id)' ), 'attachment message index exists' );
$assert( false !== strpos( $attachment_sql, 'UNIQUE KEY storage_key (storage_key)' ), 'storage key uniqueness exists' );
$assert( false === stripos( implode( ' ', $definitions ), 'FOREIGN KEY' ), 'schema has no foreign keys' );
$assert( false === stripos( implode( ' ', $definitions ), 'uploads' ), 'schema has no public uploads path' );

$assert( true === \GFVW\GFVW_Chat_Schema::maybe_migrate(), 'schema migration completes when version differs' );
$assert( 4 === $GLOBALS['gfvw_schema_calls'], 'migration attempts each table once' );
$assert( '1' === $GLOBALS['gfvw_schema_option'], 'schema version records after successful creation' );
$calls_before_skip = $GLOBALS['gfvw_schema_calls'];
$assert( true === \GFVW\GFVW_Chat_Schema::maybe_migrate(), 'current schema migration is skipped safely' );
$assert( $calls_before_skip === $GLOBALS['gfvw_schema_calls'], 'current schema does not rerun dbDelta' );
$GLOBALS['wpdb']->existing = array_slice( $GLOBALS['wpdb']->existing, 0, 3 );
$assert( false === \GFVW\GFVW_Chat_Schema::is_ready(), 'missing table fails closed' );
$GLOBALS['gfvw_schema_option'] = '';
$GLOBALS['gfvw_schema_failure'] = true;
$assert( false === \GFVW\GFVW_Chat_Schema::migrate(), 'schema creation failure is reported' );
$assert( '' === $GLOBALS['gfvw_schema_option'], 'schema version is not recorded after failure' );
$assert( ! function_exists( 'register_rest_route' ), 'no chat REST route stub or registration exists' );

echo "GFVW_CHAT_SCHEMA_TESTS_PASSED assertions={$assertions}\n";
