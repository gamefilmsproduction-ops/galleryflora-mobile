# GalleryFlora order chat Phase 1 production verification

Verified: 2026-08-04

## Production plugin

GalleryFlora Vendor Workflow 1.4.0 is active on Production.

The following runtime classes loaded successfully:

- `GFVW_Account_Service`
- `GFVW_Order_Service`
- `GFVW_Product_Service`
- `GFVW_Chat_Schema`
- `GFVW_Chat_Repository`
- `GFVW_Chat_Service`

## Chat schema

- `gfvw_chat_schema_version = 1`
- Schema readiness: yes
- All four tables existed during validation:
  - `gfvw_order_conversations`
  - `gfvw_order_messages`
  - `gfvw_message_reads`
  - `gfvw_message_attachments`
- All four tables contained zero rows during validation.

## Route and authorization regression

Existing account and vendor routes remained registered with their expected methods.

The authorization regression passed:

- Unauthenticated buyer account access: `401`
- Buyer profile: `200`
- Buyer addresses: `200`
- Buyer orders: `200`
- Buyer access to vendor orders/products: `403`
- Vendor orders: `200`
- Vendor products: `200`
- Private responses used `Cache-Control: private, no-store`.

Runtime validation markers:

- `GFVW_1_4_INSTALLED_RUNTIME=passed`
- `TEMP_GFVW_RUNTIME_PROBE_REMOVED=yes`
- `INSTALLED_PLUGIN_READONLY_VALIDATION=passed`
- `REMOTE_EXIT_CODE=0`

## Buyer application verification

- Account dashboard loaded.
- Order list loaded.
- Order `#7705` details loaded.
- Billing and shipping addresses loaded.
- Account profile and password form loaded.

## Vendor application verification

- TEST222 dashboard loaded.
- Vendor order `#7705` loaded.
- Vendor products loaded.
- Terminal fulfillment state remained `handed_to_delivery`.

## Reversible product availability test

- `GFVW Toggle Test - Do Not Buy` was disabled from the application.
- It disappeared from the public vendor store.
- It was enabled again.
- It returned to the public vendor store.
- RUSCUS was not modified.
- Test data was fully restored.

## Phase 1 limitations

- No chat REST routes exist yet.
- No application chat screens exist.
- No Write/Message buttons exist.
- No attachment upload or delivery exists.
- No chat messages or conversations were created.

## Operational note

A temporary Cloudways firewall rule was added for `57.141.0.0/24` after a Meta external crawler caused excessive PHP-FPM load. Server load returned to normal. This was unrelated to the plugin chat schema migration.
