# GalleryFlora Phase 2 Text Chat Production Verification

## Installed plugin

- GalleryFlora Vendor Workflow version 1.5.0 is active.
- `GFVW_VERSION = 1.5.0`.
- `GFVW_CHAT_SCHEMA_VERSION = 1`.
- Chat schema readiness: yes.

## Registered chat routes

- `POST /galleryflora/v1/account/orders/{id}/chat`
- `GET /galleryflora/v1/account/chats`
- `GET /galleryflora/v1/account/chats/{id}/messages`
- `POST /galleryflora/v1/account/chats/{id}/messages`
- `POST /galleryflora/v1/account/chats/{id}/read`

No attachment REST routes exist.

## Synthetic PHP validation

- `GFVW_STATE_TESTS_PASSED assertions=50`
- `GFVW_PRODUCT_TESTS_PASSED assertions=15`
- `GFVW_ACCOUNT_TESTS_PASSED assertions=22`
- `GFVW_ACCOUNT_ROUTE_TESTS_PASSED assertions=25`
- `GFVW_CHAT_SCHEMA_TESTS_PASSED assertions=41`
- `GFVW_CHAT_SECURITY_TESTS_PASSED assertions=39`
- `GFVW_CHAT_ROUTE_TESTS_PASSED assertions=21`
- `GFVW_CHAT_MESSAGE_TESTS_PASSED assertions=46`
- `GFVW_1_5_ALL_SYNTHETIC_TESTS=passed`

## Read-only runtime validation

- Unauthenticated chat access returned `401 / gfvw_auth_required`.
- Authenticated buyer chat list returned `200`.
- Authenticated vendor chat list returned `200`.
- Missing or inaccessible chat returned `404 / gfvw_chat_not_found`.
- All account chat responses used `Cache-Control: private, no-store`.
- Attachment route count was zero.
- Read-only probes did not modify chat table rows.
- `GFVW_1_5_READONLY_ROUTE_RUNTIME=passed`.
- `GFVW_15_ROUTE_RUNTIME_VALIDATION=passed`.

## Production folder repair

- The initially uploaded ZIP contained backslash-separated entry names.
- On Linux, WordPress extracted them as literal filenames containing backslashes.
- WordPress therefore could not activate the expected plugin path.
- Production source files themselves were valid.
- The malformed files were reconstructed into the correct Linux directory structure.
- Corrected plugin path: `wp-content/plugins/galleryflora-vendor-workflow/galleryflora-vendor-workflow.php`.
- The malformed original was retained temporarily at `$HOME/tmp/gfvw-malformed-original-20260804-093125`.
- Plugin activation and runtime checks passed after reconstruction.
- Future GalleryFlora ZIP archives must always use POSIX forward-slash entry names.
- This was a packaging-path defect, not a PHP or database defect.

The malformed backup was not claimed to be deleted.

## Controlled live conversation test

Order: `7705`.

Conversation: `1`.

Verified:

- Buyer and vendor participants matched the canonical order.
- Repeated conversation opening returned the same conversation ID.
- Only one conversation row was created.
- Conversation status is open.

## Buyer message test

- Buyer message ID: `1`.
- Body: `GFVW buyer test message 2026-08-04`.
- `attachment_count = 0`.
- Buyer sees `is_mine = true`.
- Vendor sees `is_mine = false`.
- Nonce retry returned message ID `1`.
- Retry created no duplicate.

## Vendor reply test

- Vendor message ID: `2`.
- Body: `GFVW vendor test reply 2026-08-04`.
- `attachment_count = 0`.
- Vendor sees `is_mine = true`.
- Buyer sees `is_mine = false`.
- Nonce retry returned message ID `2`.
- Retry created no duplicate.

## Read and unread verification

Before explicit read operations:

- Buyer unread count: `1`.
- Vendor unread count: `1`.

After buyer read:

- Buyer unread count: `0`.
- Vendor unread count remained `1`.

After vendor read:

- Buyer unread count: `0`.
- Vendor unread count: `0`.

Final database state for the test conversation:

- Conversations: `1`.
- Messages: `2`.
- Read cursor rows: `2`.
- Attachments: `0`.
- `last_message_id = 2`.
- Buyer read cursor: `2`.
- Vendor read cursor: `2`.

## Verified markers

- `GFVW_TEST_CONVERSATION_CREATED=passed`
- `GFVW_CREATE_TEST_CHAT_VALIDATION=passed`
- `GFVW_BUYER_MESSAGE_CREATED=passed`
- `GFVW_BUYER_NONCE_IDEMPOTENCY=passed`
- `GFVW_BUYER_VENDOR_VISIBILITY=passed`
- `GFVW_VENDOR_REPLY_CREATED=passed`
- `GFVW_VENDOR_NONCE_IDEMPOTENCY=passed`
- `GFVW_UNREAD_TRANSITIONS=passed`
- `GFVW_READ_CURSORS=passed`
- `GFVW_VENDOR_REPLY_READ_VALIDATION=passed`

## Remaining limitations

- No application chat list screen exists.
- No application chat detail screen exists.
- No Write/Message button exists yet.
- No image or attachment upload exists.
- No WebSocket or push notification implementation exists.
- The two production messages are deliberate test messages and must not be represented as customer communication.
