# GalleryFlora order chat Phase 3 UI verification

## Scope

This checkpoint records the locally verified buyer and vendor text-chat UI against the already verified GalleryFlora Production backend. The final local development URL used for testing was `http://localhost:8094`.

Verified routes:

- `/account/chats`
- `/account/chats/1`
- `/account/orders`
- `/account/orders/7705`
- `/account`

The controlled verification order was order `7705`, with conversation `1`.

## Vendor flow

The authenticated seller test account verified the following:

- Vendor Panel displays `Write to buyer`.
- Vendor Orders displays `Write to buyer`.
- Both actions use the canonical vendor order ID and open the existing conversation at `/account/chats/1`.
- Repeated opens do not create a duplicate conversation.
- The terminal fulfillment state `handed_to_delivery` does not block chat access.
- Existing fulfillment actions remain unchanged.
- Vendor navigation is `Panel`, `Products`, `Orders`, `Store`, `Chats`.
- Chats remains active on `/account/chats` and `/account/chats/1`.

## Buyer flow

The authenticated buyer test account verified the following:

- Buyer order list displays `Write to seller`.
- Buyer order detail displays `Write to seller`.
- Both actions use the canonical buyer order ID and open the existing conversation at `/account/chats/1`.
- No participant IDs are supplied by the client.
- The buyer account dashboard was not redesigned.
- No buyer bottom-navigation chat item was added.

## Chat list

On `/account/chats`:

- One `Chats` page heading is shown.
- The conversation card, counterpart name and role, order number and status, and last-message preview load.
- Refresh works and the card opens the conversation detail.
- Private account data is not displayed.

## Chat detail

On `/account/chats/1`:

- The main heading is `Chat`.
- `Back to chats` works.
- Counterpart name, role and order number load below the heading.
- Buyer and vendor messages render as text with own messages on the right and counterpart messages on the left.
- Refresh and the multiline composer work.
- Empty Send remains disabled.
- No attachment, camera or upload control exists.

## Deliberate technical test messages

The following messages were used only for technical verification and are not real customer communication:

1. Buyer: `GFVW buyer test message 2026-08-04`
2. Vendor: `GFVW vendor test reply 2026-08-04`
3. Seller: `РџСЂРёРІРµС‚ СЏ РїРѕРєСѓРїР°С‚РµР»СЊ`
4. Buyer: `РџСЂРёРІРµС‚ СЏ РїСЂРѕРґР°РІРµС†`

The seller message became visible to the buyer and the buyer message became visible to the seller. Server-confirmed messages were rendered, no permanent fake message IDs were generated, and no duplicate conversation was created.

## Implementation checkpoints

Phase 3A:

- `99166b0` — `feat: add order chat client API`
- `22b9fcc` — `feat: add standalone order chat screens`

Navigation:

- `ae9c85661cabb6bd5bc203e80b4b3fdb59c1f60f` — `feat: add vendor chat navigation`

Order entry:

- `273d784d29e375965e9320bc6d8e4ab7bad76e0c` — `feat: add order chat entry actions`

## Local API routes

- `POST /api/galleryflora/account/orders/{id}/chat`
- `GET /api/galleryflora/account/chats`
- `GET /api/galleryflora/account/chats/{id}/messages`
- `POST /api/galleryflora/account/chats/{id}/messages`
- `POST /api/galleryflora/account/chats/{id}/read`

## Privacy and security

- The existing account proxy and Bearer-auth forwarding are reused.
- The UI sends no buyer, vendor, sender, participant or store IDs.
- Only the trusted order ID is used to open a chat.
- Chat responses use private/no-store behavior.
- Message bodies, JWTs and authorization headers are not logged by the implementation.
- Raw WordPress errors are not displayed.
- Attachment functionality is absent.
- No aggressive polling, WebSockets or push notifications exist.

## Development incident

The first order-entry test returned a local HTTP 500 because Expo could not resolve `app/api/galleryflora/account/orders/[id]/chat+api.ts`. The file existed and Git state was correct. Stopping Expo, clearing `.expo` and `node_modules/.cache`, and restarting with `--clear` resolved the stale Expo/Metro routing cache. No backend or Production correction was required.

## Remaining limitations

- No image attachments.
- No file upload or download.
- No camera or media picker.
- No attachment retention or deletion policy implementation.
- No WebSocket real-time delivery.
- No push notifications.
- No unread badge in bottom navigation.
- No buyer Chats shortcut outside order entry and `Back to chats`.
- The current UI uses manual Refresh.
