import { config } from '@/src/constants/config';

export type VendorResource = 'orders' | 'products';

const FULFILLMENT_STATES = ['new', 'accepted', 'preparing', 'ready_for_dispatch', 'handed_to_delivery'] as const;
const TRANSITION_ACTIONS = ['accept', 'start_preparing', 'mark_ready', 'hand_to_delivery'] as const;

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function readNumber(value: unknown): number | null {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function readSafeDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const date = value.trim();
  return /^\d{4}-\d{2}-\d{2}(?:T|\s)/.test(date) && Number.isFinite(Date.parse(date)) ? date : null;
}

function readPageValue(body: unknown, key: string, fallback: number): number {
  if (isRecord(body)) {
    const value = readNumber(body[key]);
    if (value !== null && value >= 0) return Math.trunc(value);
  }
  return fallback;
}

function readItems(value: unknown, keys: string[]): JsonRecord[] {
  if (Array.isArray(value)) return value.filter(isRecord);
  if (!isRecord(value)) return [];
  for (const key of keys) {
    if (Array.isArray(value[key])) return value[key].filter(isRecord);
  }
  if (isRecord(value.data)) return readItems(value.data, keys);
  return [];
}

function normalizeProduct(product: JsonRecord) {
  const id = readNumber(product.id);
  if (!id || !Number.isInteger(id)) return null;
  const images = Array.isArray(product.images) ? product.images : [];
  const firstImage = images.find(isRecord);
  const stockStatus = readString(product.stock_status);
  const inStock = typeof product.in_stock === 'boolean' ? product.in_stock : stockStatus === 'instock' ? true : stockStatus === 'outofstock' ? false : null;
  const enabled = typeof product.enabled === 'boolean' ? product.enabled : null;
  const toggleAllowed = typeof product.toggle_allowed === 'boolean' ? product.toggle_allowed : null;
  return {
    date: readString(product.date_created) ?? readString(product.date),
    id,
    image: readString(product.image) ?? readString(firstImage?.src) ?? readString(firstImage?.url),
    isInStock: inStock,
    name: readString(product.name) ?? `Product ${id}`,
    price: readString(product.price) ?? readString(product.regular_price),
    currency: readString(product.currency),
    stockQuantity: readNumber(product.stock_quantity),
    enabled,
    toggleAllowed,
    stock_quantity: readNumber(product.stock_quantity),
    stock_status: stockStatus,
    toggle_allowed: toggleAllowed,
    slug: readString(product.slug),
    status: readString(product.status) ?? 'unknown',
    stockStatus: readString(product.stock_status) ?? (inStock === null ? 'unknown' : inStock ? 'instock' : 'outofstock'),
  };
}

function normalizeLineItem(lineItem: JsonRecord) {
  const id = readNumber(lineItem.id);
  const quantity = readNumber(lineItem.quantity);
  const name = readString(lineItem.name);
  if (!name) return null;
  return {
    id: id && Number.isInteger(id) ? id : null,
    name,
    quantity: quantity && quantity > 0 ? Math.trunc(quantity) : 1,
    total: readString(lineItem.total) ?? readString(lineItem.subtotal),
  };
}

function normalizeOrder(order: JsonRecord) {
  const id = readNumber(order.id);
  if (!id || !Number.isInteger(id)) return null;
  const fulfillmentState = readString(order.fulfillment_state) ?? readString(order.status);
  if (!fulfillmentState || !(FULFILLMENT_STATES as readonly string[]).includes(fulfillmentState)) return null;
  const allowedNextAction = readString(order.allowed_next_action);
  const rawLineItems = Array.isArray(order.line_items) ? order.line_items : Array.isArray(order.lineItems) ? order.lineItems : [];
  return {
    allowed_next_action: allowedNextAction && (TRANSITION_ACTIONS as readonly string[]).includes(allowedNextAction) ? allowedNextAction : null,
    currency: readString(order.currency),
    date: readSafeDate(order.date_created) ?? readSafeDate(order.date),
    id,
    lineItems: rawLineItems.map((item) => (isRecord(item) ? normalizeLineItem(item) : null)).filter(Boolean),
    number: readString(order.number) ?? String(id),
    status: fulfillmentState,
    total: readString(order.vendor_total) ?? readString(order.total),
  };
}

function errorMessage(status: number): string {
  if (status === 401) return 'Authentication required.';
  if (status === 403) return 'Vendor access is not permitted.';
  if (status === 404) return 'Vendor data endpoint was not found.';
  if (status >= 500) return 'GalleryFlora vendor data is temporarily unavailable.';
  return 'Vendor data could not be loaded.';
}

function methodNotAllowed() {
  return Response.json({ message: 'This vendor endpoint does not support that method.' }, {
    headers: { 'Cache-Control': 'private, no-store' },
    status: 405,
  });
}

export async function proxyVendorData(request: Request, resource: VendorResource): Promise<Response> {
  if (request.method !== 'GET') return methodNotAllowed();

  const authorization = request.headers.get('authorization');
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
    return Response.json({ message: 'Authentication required.' }, {
      headers: { 'Cache-Control': 'private, no-store' },
      status: 401,
    });
  }

  const incomingUrl = new URL(request.url);
  const page = Math.max(1, Math.min(10000, Number(incomingUrl.searchParams.get('page')) || 1));
  const perPage = Math.max(1, Math.min(100, Number(incomingUrl.searchParams.get('per_page')) || 12));
  const upstreamPath = resource === 'products'
    ? '/wp-json/galleryflora/v1/vendor/products'
    : '/wp-json/galleryflora/v1/vendor/orders';
  const upstreamUrl = new URL(upstreamPath, new URL(config.apiBaseUrl).origin);
  upstreamUrl.searchParams.set('page', String(page));
  upstreamUrl.searchParams.set('per_page', String(perPage));
  if (resource === 'products') {
    const availability = incomingUrl.searchParams.get('availability');
    if (availability && ['all', 'active', 'disabled', 'out_of_stock'].includes(availability)) upstreamUrl.searchParams.set('availability', availability);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.apiTimeoutMs);
  try {
    const response = await fetch(upstreamUrl, {
      headers: { Accept: 'application/json', Authorization: authorization },
      signal: controller.signal,
    });
    if (!response.ok) {
      return Response.json({ message: errorMessage(response.status) }, {
        headers: { 'Cache-Control': 'private, no-store' },
        status: response.status,
      });
    }

    const body: unknown = await response.json();
    const items = resource === 'products'
      ? readItems(body, ['products', 'items']).map(normalizeProduct).filter(Boolean)
      : readItems(body, ['orders', 'items']).map(normalizeOrder).filter(Boolean);
    const headerTotalValue = response.headers.get('x-wp-total');
    const headerTotalPagesValue = response.headers.get('x-wp-totalpages');
    const headerTotal = headerTotalValue ? Number(headerTotalValue) : Number.NaN;
    const headerTotalPages = headerTotalPagesValue ? Number(headerTotalPagesValue) : Number.NaN;
    const total = readPageValue(body, 'total', Number.isFinite(headerTotal) ? headerTotal : items.length);
    const totalPages = readPageValue(body, 'total_pages', Number.isFinite(headerTotalPages) ? headerTotalPages : items.length ? 1 : 0);
    return Response.json({ items, total, total_pages: totalPages }, {
      headers: {
        'Cache-Control': 'private, no-store',
        'X-WP-Total': String(total),
        'X-WP-TotalPages': String(totalPages),
      },
      status: 200,
    });
  } catch {
    const message = controller.signal.aborted ? 'GalleryFlora vendor data timed out.' : 'GalleryFlora vendor data is unavailable.';
    return Response.json({ message }, {
      headers: { 'Cache-Control': 'private, no-store' },
      status: 502,
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function proxyVendorAvailability(request: Request): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed();
  const authorization = request.headers.get('authorization');
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) return Response.json({ message: 'Authentication required.' }, { headers: { 'Cache-Control': 'private, no-store' }, status: 401 });
  const match = new URL(request.url).pathname.match(/\/products\/(\d+)\/availability$/);
  const id = match ? Number(match[1]) : 0;
  if (!Number.isInteger(id) || id < 1) return Response.json({ message: 'Invalid product ID.' }, { headers: { 'Cache-Control': 'private, no-store' }, status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { body = null; }
  if (!isRecord(body) || Object.keys(body).length !== 1 || typeof body.enabled !== 'boolean') return Response.json({ message: 'A boolean enabled value is required.' }, { headers: { 'Cache-Control': 'private, no-store' }, status: 400 });
  const upstreamUrl = new URL(`/wp-json/galleryflora/v1/vendor/products/${id}/availability`, new URL(config.apiBaseUrl).origin);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.apiTimeoutMs);
  try {
    const response = await fetch(upstreamUrl, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: authorization }, body: JSON.stringify(body), signal: controller.signal });
    const payload = await response.json().catch(() => ({ message: errorMessage(response.status) }));
    return Response.json(payload, { headers: { 'Cache-Control': 'private, no-store' }, status: response.status });
  } catch {
    return Response.json({ message: 'GalleryFlora vendor data is unavailable.' }, { headers: { 'Cache-Control': 'private, no-store' }, status: 502 });
  } finally { clearTimeout(timeout); }
}

export async function proxyVendorOrderTransition(request: Request): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed();
  const authorization = request.headers.get('authorization');
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) return Response.json({ message: 'Authentication required.' }, { headers: { 'Cache-Control': 'private, no-store' }, status: 401 });
  const match = new URL(request.url).pathname.match(/\/orders\/(\d+)\/transition$/);
  const id = match ? Number(match[1]) : 0;
  if (!Number.isInteger(id) || id < 1) return Response.json({ message: 'Invalid order ID.' }, { headers: { 'Cache-Control': 'private, no-store' }, status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { body = null; }
  if (!isRecord(body) || Object.keys(body).length !== 1 || typeof body.action !== 'string' || !(TRANSITION_ACTIONS as readonly string[]).includes(body.action)) {
    return Response.json({ message: 'A supported action is required.' }, { headers: { 'Cache-Control': 'private, no-store' }, status: 400 });
  }
  const upstreamUrl = new URL(`/wp-json/galleryflora/v1/vendor/orders/${id}/transition`, new URL(config.apiBaseUrl).origin);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.apiTimeoutMs);
  try {
    const response = await fetch(upstreamUrl, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: authorization },
      body: JSON.stringify({ action: body.action }),
      signal: controller.signal,
    });
    if (!response.ok) return Response.json({ message: response.status === 409 ? 'Order status changed. Refresh and try again.' : errorMessage(response.status) }, { headers: { 'Cache-Control': 'private, no-store' }, status: response.status });
    const payload: unknown = await response.json();
    if (!isRecord(payload)) return Response.json({ message: 'Vendor order response was invalid.' }, { headers: { 'Cache-Control': 'private, no-store' }, status: 502 });
    const normalized = normalizeOrder(payload);
    if (!normalized) return Response.json({ message: 'Vendor order response was invalid.' }, { headers: { 'Cache-Control': 'private, no-store' }, status: 502 });
    return Response.json(normalized, { headers: { 'Cache-Control': 'private, no-store' }, status: 200 });
  } catch {
    return Response.json({ message: controller.signal.aborted ? 'GalleryFlora vendor data timed out.' : 'GalleryFlora vendor data is unavailable.' }, { headers: { 'Cache-Control': 'private, no-store' }, status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
