# GalleryFlora Current Project State

Checkpoint date:
2026-08-03

Current development branch:
feature/vendor-dashboard-product-toggle

Verified source HEAD before this documentation commit:
52cbb0d94ada0a5183dd64db1b1d5853a5b80096

Production branch:
master

Production master SHA:
f106b1b75ca87aa0df48d124fdb40bdef41f911c

## Verified application functionality

- WordPress JWT authentication works.
- Buyer and vendor account roles remain separated.
- Vendor dashboard is protected by authenticated role hydration.
- Seller workspace navigation:
  - Panel → /account
  - Products → /account/products
  - Orders → /account/orders
  - Store → /account/store
  - More → /account/settings
- Seller dashboard displays real vendor product and order data.
- Products screen supports:
  - All
  - Active
  - Disabled
  - Out of stock
- Product availability switches are present on:
  - /account
  - /account/products
- Price and currency are safely formatted.
- No vendor_id or seller_id is accepted from the browser.

## Verified WordPress plugin

Plugin:
GalleryFlora Vendor Workflow

Installed Production version:
1.2.0

Protected routes:

- GET /wp-json/galleryflora/v1/vendor/orders
- POST /wp-json/galleryflora/v1/vendor/orders/{id}/transition
- GET /wp-json/galleryflora/v1/vendor/products
- POST /wp-json/galleryflora/v1/vendor/products/{id}/availability

Product availability meta:

- _gfvw_vendor_disabled
- _gfvw_previous_product_status

Order fulfillment meta:

- _gfvw_fulfillment_state
- _gfvw_fulfillment_audit

## Verified product availability behavior

The product availability workflow was tested end-to-end using an isolated TEST222 product.

Confirmed:

- the vendor sees only owned products;
- disabling changes the product to Disabled in the application;
- the disabled product remains visible to the vendor;
- the disabled product disappears from the public seller storefront;
- the disabled product cannot be purchased;
- enabling safely restores the product;
- another vendor's product cannot be controlled;
- the RUSCUS product was not affected by the isolated test.

## Verified Cloudways runtime

- PHP 8.2.32
- WordPress 7.0.2
- WooCommerce 10.7.0
- Dokan Lite 5.0.2
- HPOS enabled
- order workflow synthetic tests: 37 assertions
- product availability synthetic tests: 15 assertions
- PHP lint passed
- all four REST routes registered
- plugin version 1.2.0 active

## Production ZIP

Path:

wordpress-plugins/dist/galleryflora-vendor-workflow.zip

Known verified SHA-256:

DF05E046F31EEA05AEFB6C82707AC66C0E40B2A0F8967EF8F575F5A86486880B

Note:

The ZIP is ignored by Git. Production source files are tracked and the ZIP can be rebuilt.

## Security requirements that must remain unchanged

- never trust a client vendor_id or seller_id;
- derive identity from the authenticated WordPress REST user;
- never expose JWTs, passwords or private customer data;
- browser requests use the application proxy;
- ownership checks fail closed;
- disabled products cannot bypass approval when re-enabled;
- order fulfillment state remains separate from WooCommerce core status;
- master must not be modified until final validation and merge approval.

## Verified vendor order workflow

- GalleryFlora Vendor Workflow 1.2.0 is active in WordPress.
- Secure single-vendor top-level Dokan orders are supported.
- Vendor sub-order protections remain supported.
- Vendor order listing is authenticated and ownership-scoped.
- The application transition proxy accepts only:
  - accept
  - start_preparing
  - mark_ready
  - hand_to_delivery
- The browser never submits vendor_id or seller_id.
- The full workflow was verified end-to-end using an isolated test order:
  - new
  - accepted
  - preparing
  - ready_for_dispatch
  - handed_to_delivery
- Every transition returned the authoritative server state and next action.
- The final state returned no next action.
- WooCommerce core order status remained unchanged throughout.
- Order parent relationship and Dokan ownership remained unchanged.
- Four audit events were recorded.
- The final action required confirmation.
- Cancelling confirmation did not modify the order.
- No customer private data was exposed in the seller interface.
- Seller dashboard and Orders screen both display the vendor order.
- Product availability workflow remained operational.

## Previous verified application branch

- Branch: feature/vendor-order-actions-ui
- Verified source HEAD before this documentation commit:
  75357695ab63069ff6e30b17d1139fa0ae85fca2

## Verified buyer-account checkpoint (2026-08-03)

### Plugin

- GalleryFlora Vendor Workflow version 1.3.0 is installed and active on WordPress.
- WordPress boot passed.
- The plugin runtime constant reports version 1.3.0.
- Production ZIP SHA-256: B832BF9233017956F1FFAC2B0616935C8102CF23A4D1E0A9B37257ACB4E4A179

### Verified tests

- Vendor order state-machine: 50 assertions.
- Product availability: 15 assertions.
- Buyer account service: 22 assertions.
- Account route registration: 25 assertions.
- PHP lint passed for all plugin production and synthetic test files.

### Buyer routes

- GET /galleryflora/v1/account/orders
- GET /galleryflora/v1/account/orders/{id}
- GET, POST, PUT, PATCH /galleryflora/v1/account/addresses
- GET, POST, PUT, PATCH /galleryflora/v1/account/profile
- POST /galleryflora/v1/account/password

### Security verified

- Unauthenticated account API requests return 401.
- Buyer profile, addresses, order list and own order detail return 200.
- Buyers cannot access vendor order or product APIs and receive 403.
- Private account responses use Cache-Control: private, no-store.
- Vendor/internal order fields are excluded from buyer responses.
- Identity comes from the authenticated WordPress user.
- Client user_id, customer_id, vendor_id and seller_id are not accepted for ownership.
- Password GET is not routed and returns 404 rest_no_route.

### Vendor regression

- Vendor orders API returns 200.
- Vendor products API returns 200.
- Existing product availability switches remain operational.
- Existing vendor fulfillment workflow remains operational.

### UI verified locally

Buyer account dashboard enables:

- Orders
- Addresses
- Favorites
- Account details

Verified locally:

- buyer order history;
- buyer order detail;
- profile loading and saving;
- address loading and saving;
- mobile layouts without horizontal overflow.

### Test data restoration

- Controlled profile and address save tests passed.
- All temporary test changes were restored.
- Final restoration probe passed.

## Current application branch

- Branch: feature/buyer-account-workspace
- Verified source HEAD before this documentation commit:
  aa9073d4db22fd3d5b357730e00a6b56d0e8a961

## Not yet verified

- End-to-end password change was intentionally not performed.
- Support remains disabled.
- Buyer frontend changes have not yet been deployed to the production application.
- The feature branch has not been merged into master.

## Next planned work

1. Verify isolation using a second vendor account.
2. Verify a buyer account does not receive seller navigation or seller APIs.
3. Verify expired/invalid authentication handling.
4. Verify repeated or stale transitions return sanitized errors.
5. Verify a Dokan multi-vendor checkout exposes only each vendor’s own sub-order.
6. Fix the stretched dashboard order filter chips on wide screens.
7. Run final application regression testing.
8. Remove temporary test order, product and buyer.
9. Disable the temporary test bank-transfer method.
10. Deploy the application only after final approval.
11. Merge to master only after deployment verification.

Do not include:

- passwords;
- JWT values;
- SSH private or public keys;
- Cloudways credentials;
- real customer details;
- real order IDs;
- private emails beyond synthetic or already public documentation needs.
