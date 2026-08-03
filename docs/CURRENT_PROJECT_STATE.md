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
1.1.0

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
- plugin version 1.1.0 active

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

## Next planned work

1. Remove or trash the temporary GFVW Toggle Test product after testing.
2. Create an isolated test order for TEST222.
3. Verify the fulfillment chain:
   - new
   - accepted
   - preparing
   - ready_for_dispatch
   - handed_to_delivery
4. Add safe order actions to the mobile vendor interface.
5. Test buyer/vendor behavior.
6. Review and push the final application deployment only after approval.
7. Merge to master only after complete regression testing.

Do not include:

- passwords;
- JWT values;
- SSH private or public keys;
- Cloudways credentials;
- real customer details;
- real order IDs;
- private emails beyond synthetic or already public documentation needs.
