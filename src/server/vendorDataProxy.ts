import { config } from '@/src/constants/config';

export type VendorResource = 'orders' | 'products';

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
  const inStock = typeof product.in_stock === 'boolean' ? product.in_stock : null;
  return {
    date: readString(product.date_created),
    id,
    image: readString(firstImage?.src) ?? readString(firstImage?.url),
    isInStock: inStock,
    name: readString(product.name) ?? `Product ${id}`,
    price: readString(product.price) ?? readString(product.regular_price),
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
  const rawLineItems = Array.isArray(order.line_items) ? order.line_items : Array.isArray(order.lineItems) ? order.lineItems : [];
  return {
    currency: readString(order.currency),
    date: readString(order.date_created),
    id,
    lineItems: rawLineItems.map((item) => (isRecord(item) ? normalizeLineItem(item) : null)).filter(Boolean),
    number: readString(order.number) ?? String(id),
    status: readString(order.fulfillment_state) ?? readString(order.status) ?? 'unknown',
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
  return Response.json({ message: 'Only read-only GET requests are supported.' }, {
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
    ? '/wp-json/dokan/v1/products'
    : '/wp-json/galleryflora/v1/vendor/orders';
  const upstreamUrl = new URL(upstreamPath, new URL(config.apiBaseUrl).origin);
  upstreamUrl.searchParams.set('page', String(page));
  upstreamUrl.searchParams.set('per_page', String(perPage));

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
    return Response.json({ items }, {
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
