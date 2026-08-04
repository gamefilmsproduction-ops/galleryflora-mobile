<?php
/**
 * Plugin Name: GalleryFlora Vendor Workflow
 * Description: Protected vendor-scoped fulfillment state and product availability endpoints for GalleryFlora.
 * Version: 1.6.0
 * Requires at least: 6.4
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 */

defined( 'ABSPATH' ) || exit;

define( 'GFVW_VERSION', '1.6.0' );
define( 'GFVW_CHAT_SCHEMA_VERSION', '1' );
define( 'GFVW_PLUGIN_FILE', __FILE__ );

require_once __DIR__ . '/includes/class-gfvw-response-normalizer.php';
require_once __DIR__ . '/includes/class-gfvw-order-service.php';
require_once __DIR__ . '/includes/class-gfvw-product-service.php';
require_once __DIR__ . '/includes/class-gfvw-account-service.php';
require_once __DIR__ . '/includes/class-gfvw-rest-controller.php';
require_once __DIR__ . '/includes/class-gfvw-chat-schema.php';
require_once __DIR__ . '/includes/class-gfvw-chat-repository.php';
require_once __DIR__ . '/includes/class-gfvw-chat-service.php';
require_once __DIR__ . '/includes/class-gfvw-chat-attachment-service.php';

add_action( 'rest_api_init', array( 'GFVW\\GFVW_REST_Controller', 'register_routes' ) );
add_action( 'rest_api_init', array( 'GFVW\\GFVW_REST_Controller', 'register_attachment_routes' ), 20 );
add_filter( 'rest_post_dispatch', array( 'GFVW\\GFVW_REST_Controller', 'add_private_headers' ), 10, 3 );
add_filter( 'rest_pre_serve_request', array( 'GFVW\\GFVW_REST_Controller', 'serve_private_attachment' ), 10, 4 );
add_action( 'plugins_loaded', array( 'GFVW\\GFVW_Chat_Schema', 'maybe_migrate' ), 20 );
