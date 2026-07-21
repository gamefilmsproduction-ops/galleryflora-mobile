# GalleryFlora Mobile

Expo/React Native application for the GalleryFlora B2B flower marketplace. The current delivery includes the typed public catalog API foundation plus polished, responsive Home and Catalog experiences backed by live GalleryFlora data.

## Stack

- Expo SDK 57, React Native, TypeScript (strict)
- Expo Router with five bottom tabs
- React Native StyleSheet and Safe Area
- `expo-image`, `@expo/vector-icons`
- AsyncStorage-backed Favorites and Cart state
- ESLint and TypeScript checks

## Local development

```bash
npm install
npx expo start
```

Use the QR code in Expo Go for Android/iPhone. On Windows PowerShell systems that block `npm.ps1`, use `npm.cmd` and `npx.cmd` instead.

Web:

```bash
npx.cmd expo start --web --port 8089
```

Server-ready web export, required for the same-origin API routes:

```bash
npm run export:web
```

## API architecture

Public catalog data comes from the WooCommerce Store API:

`https://galleryflora.eu/wp-json/wc/store/v1`

Implemented endpoints:

- `GET /products`
- `GET /products/{id}`
- `GET /products?type=variation&parent={id}`
- `GET /products/categories`

Raw WooCommerce responses are validated at the boundary, mapped into `AppProduct` / `AppCategory`, then exposed to UI code. The client includes request cancellation, a 15-second timeout, descriptive errors, and an in-memory five-minute session cache. No WooCommerce credentials or private secrets are present in the app.

Home and Catalog request real products and categories. Native apps call the public Store API directly. Because the backend does not currently provide an `Access-Control-Allow-Origin` header, Expo Web uses a same-origin, read-only Expo Router API route that forwards only an explicit allowlist of public catalog query parameters. It has no credentials or write methods. API failures are surfaced as explicit retryable error states; the marketplace screens do not substitute mock products.

Some marketplace fields are optional in the Store API. Country, stem length, pack, and minimum order are mapped from public product attributes when present; otherwise the application model uses `null`. Supplier data is not available through the three public endpoints in scope, so no supplier backend is claimed or mocked in this delivery.

## Current scope and limitations

- Home merchandising, live categories, a timer-safe responsive product carousel, the Catalog grid, API-backed search/sort/category selection, loading/error/empty states, and reusable product cards are implemented.
- Catalog filters support availability, minimum and maximum price, and category selection. Availability and price are applied to products loaded in the current Catalog session; category selection requests the corresponding API collection.
- Product routes load real GalleryFlora galleries, price ranges, stock state, attributes and descriptions. Real variation options are requested from the Store API for variable products.
- Favorites and the local cart persist through AsyncStorage and stay synchronized across Home, Catalog, Product, Favorites and Cart views. Cart lines retain product/variation identity, selected options, quantity and price.
- Checkout and payment remain intentionally deferred. The Cart screen displays an informational disabled checkout action and does not send orders or payment data.
- The public Store API currently exposes six test variations whose parent product is unavailable and whose `is_purchasable` flags are false. The app honors that backend state; it does not fabricate a purchasable variable product for demonstrations.
- The interface uses the native cross-platform system font stack. Suppliers and Profile remain functional placeholders for their planned stages.
- Price is mapped according to WooCommerce Store API minor units. A currency-conversion plugin may render different HTML on the website; the app treats structured `prices` fields as authoritative.
- iOS native compilation requires macOS; Expo Go can be used from Windows on a physical iPhone.
- No preview or public deployment is performed without client approval.
- Web output is `server`, not a static-only bundle, because GalleryFlora currently omits the browser CORS allow-origin response header. EAS Hosting or another Expo server-compatible host is required for the live Web catalog.
- `npm audit --omit=dev` currently reports 11 moderate findings inherited through Expo build tooling (`xcode` → `uuid`). Expo Doctor passes 20/20 checks. The suggested forced audit fix would install an incompatible `expo-splash-screen` version, so it has deliberately not been applied; recheck after the next compatible Expo SDK patch.

## DEMO FOR CLIENT

This section is prepared for the later demo delivery. After the feature stages and QA are complete:

- Local: `npx expo start`
- Expo Go: scan the QR code from the same network
- Web: `npx expo start --web`
- Preview build: configure EAS, then use `eas build --profile preview`
- Public web link: configure EAS Hosting, export the web build, and deploy only after approval

The resulting approved URL can be sent to the client through Telegram. EAS login/project linking and publishing are deliberately not performed in this stage.
