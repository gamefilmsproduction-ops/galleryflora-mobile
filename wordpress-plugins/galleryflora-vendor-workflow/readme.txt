=== GalleryFlora Vendor Workflow ===
Contributors: galleryflora
Requires at least: 6.4
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later

== Description ==
Provides protected, vendor-scoped GalleryFlora fulfillment state for Dokan vendor suborders.

The plugin does not change WooCommerce order status, create customer-visible notes, send emails,
or store credentials. It requires the authenticated WordPress REST user and fails closed when
WooCommerce or the required Dokan ownership helpers are unavailable.

== Routes ==
* GET /wp-json/galleryflora/v1/vendor/orders
* POST /wp-json/galleryflora/v1/vendor/orders/{id}/transition

Only the four sequential fulfillment actions are accepted: accept, start_preparing, mark_ready,
and hand_to_delivery.
