=== GalleryFlora Vendor Workflow ===
Contributors: galleryflora
Requires at least: 6.4
Requires PHP: 7.4
Stable tag: 1.6.0
License: GPLv2 or later

== Description ==
Provides protected, vendor-scoped GalleryFlora fulfillment state and product availability for Dokan vendors.
It also provides private, ownership-scoped WooCommerce customer account data for authenticated buyers.
It supports one normalized private JPEG, PNG or WebP image per authenticated order-chat message.

The plugin does not change WooCommerce order status, create customer-visible notes, send emails,
or store credentials. It requires the authenticated WordPress REST user and fails closed when
WooCommerce or the required Dokan ownership helpers are unavailable.

== Routes ==
* GET /wp-json/galleryflora/v1/vendor/orders
* POST /wp-json/galleryflora/v1/vendor/orders/{id}/transition
* GET /wp-json/galleryflora/v1/vendor/products
* POST /wp-json/galleryflora/v1/vendor/products/{id}/availability
* GET /wp-json/galleryflora/v1/account/orders
* GET /wp-json/galleryflora/v1/account/orders/{id}
* GET, PATCH /wp-json/galleryflora/v1/account/addresses
* GET, PATCH /wp-json/galleryflora/v1/account/profile
* POST /wp-json/galleryflora/v1/account/password
* POST /wp-json/galleryflora/v1/account/orders/{id}/chat
* GET /wp-json/galleryflora/v1/account/chats
* GET /wp-json/galleryflora/v1/account/chats/{id}/messages
* POST /wp-json/galleryflora/v1/account/chats/{id}/messages
* POST /wp-json/galleryflora/v1/account/chats/{id}/read
* POST /wp-json/galleryflora/v1/account/chats/{id}/image-messages
* GET /wp-json/galleryflora/v1/account/chats/{id}/attachments/{attachment_id}

Only the four sequential fulfillment actions are accepted: accept, start_preparing, mark_ready,
and hand_to_delivery.
