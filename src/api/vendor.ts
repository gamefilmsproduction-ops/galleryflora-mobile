import { Platform } from 'react-native';

import { config } from '@/src/constants/config';

export type VendorFulfillmentState = 'new' | 'accepted' | 'preparing' | 'ready_for_dispatch' | 'handed_to_delivery';
export type VendorTransitionAction = 'accept' | 'start_preparing' | 'mark_ready' | 'hand_to_delivery';

const FULFILLMENT_STATES: readonly VendorFulfillmentState[] = ['new', 'accepted', 'preparing', 'ready_for_dispatch', 'handed_to_delivery'];
const TRANSITION_ACTIONS: readonly VendorTransitionAction[] = ['accept', 'start_preparing', 'mark_ready', 'hand_to_delivery'];

export type VendorProductSummary = {
  date: string | null;
  id: number;
  image: string | null;
  isInStock: boolean | null;
  name: string;
  price: string | null;
  currency: string | null;
  stockQuantity: number | null;
  enabled: boolean | null;
  toggleAllowed: boolean | null;
  slug: string | null;
  status: string;
  stockStatus: string;
};

export type VendorOrderLineSummary = {
  id: number | null;
  name: string;
  quantity: number;
  total: string | null;
};

export type VendorOrderSummary = {
  allowedNextAction: VendorTransitionAction | null;
  currency: string | null;
  date: string | null;
  id: number;
  lineItems: VendorOrderLineSummary[];
  number: string;
  status: VendorFulfillmentState;
  total: string | null;
};

export type VendorPage<T> = {
  items: T[];
  total: number;
  totalPages: number;
};

export type VendorErrorCode = 'unauthorized' | 'forbidden' | 'unavailable' | 'invalid' | 'cancelled';

export class VendorApiError extends Error {
  readonly code: VendorErrorCode;
  readonly status?: number;

  constructor(code: VendorErrorCode, status?: number) {
    super(code);
    this.name = 'VendorApiError';
    this.code = code;
    this.status = status;
  }
}

function vendorUrl(resource: 'orders' | 'products', page: number, perPage: number, availability = 'all'): string {
  if (Platform.OS === 'web') return `/api/galleryflora/vendor/${resource}?page=${page}&per_page=${perPage}${resource === 'products' ? `&availability=${encodeURIComponent(availability)}` : ''}`;
  const origin = new URL(config.apiBaseUrl).origin;
  const path = resource === 'products' ? '/wp-json/galleryflora/v1/vendor/products' : '/wp-json/galleryflora/v1/vendor/orders';
  return `${origin}${path}?page=${page}&per_page=${perPage}${resource === 'products' ? `&availability=${encodeURIComponent(availability)}` : ''}`;
}

function readPageHeader(value: string | null, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : fallback;
}

function parseItemArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  for (const key of ['items', 'products', 'orders', 'data']) {
    if (Array.isArray(record[key])) return record[key];
  }
  return [];
}

function normalizeDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const date = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}(?:T|\s)/.test(date) || !Number.isFinite(Date.parse(date))) return null;
  return date;
}

function normalizeFulfillmentState(value: unknown): VendorFulfillmentState | null {
  return typeof value === 'string' && (FULFILLMENT_STATES as readonly string[]).includes(value) ? value as VendorFulfillmentState : null;
}

function normalizeTransitionAction(value: unknown): VendorTransitionAction | null {
  return typeof value === 'string' && (TRANSITION_ACTIONS as readonly string[]).includes(value) ? value as VendorTransitionAction : null;
}

function normalizeProduct(value: unknown): VendorProductSummary | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const id = Number(raw.id);
  if (!Number.isInteger(id) || id <= 0 || typeof raw.name !== 'string') return null;
  const stockStatus = typeof raw.stock_status === 'string' ? raw.stock_status : typeof raw.stockStatus === 'string' ? raw.stockStatus : 'unknown';
  const isInStock = typeof raw.isInStock === 'boolean' ? raw.isInStock : stockStatus === 'instock' ? true : stockStatus === 'outofstock' ? false : null;
  return {
    date: typeof raw.date === 'string' ? raw.date : null,
    id,
    image: typeof raw.image === 'string' ? raw.image : null,
    isInStock,
    name: raw.name,
    price: typeof raw.price === 'string' ? raw.price : null,
    currency: typeof raw.currency === 'string' ? raw.currency : null,
    stockQuantity: typeof raw.stock_quantity === 'number' ? raw.stock_quantity : null,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : null,
    toggleAllowed: typeof raw.toggle_allowed === 'boolean' ? raw.toggle_allowed : typeof raw.toggleAllowed === 'boolean' ? raw.toggleAllowed : null,
    slug: typeof raw.slug === 'string' ? raw.slug : null,
    status: typeof raw.status === 'string' ? raw.status : 'unknown',
    stockStatus,
  };
}

function normalizeOrder(value: unknown): VendorOrderSummary | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const id = Number(raw.id);
  if (!Number.isInteger(id) || id <= 0 || typeof raw.number !== 'string') return null;
  const lineItems = Array.isArray(raw.lineItems) ? raw.lineItems : Array.isArray(raw.line_items) ? raw.line_items : [];
  const fulfillmentState = normalizeFulfillmentState(raw.fulfillment_state) ?? normalizeFulfillmentState(raw.status);
  if (!fulfillmentState) return null;
  return {
    allowedNextAction: normalizeTransitionAction(raw.allowed_next_action),
    currency: typeof raw.currency === 'string' ? raw.currency : null,
    date: normalizeDate(raw.date),
    id,
    lineItems: lineItems.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const line = item as Record<string, unknown>;
      if (typeof line.name !== 'string') return [];
      return [{
        id: Number.isInteger(Number(line.id)) ? Number(line.id) : null,
        name: line.name,
        quantity: Number.isFinite(Number(line.quantity)) ? Math.max(1, Math.trunc(Number(line.quantity))) : 1,
        total: typeof line.total === 'string' ? line.total : null,
      }];
    }),
    number: raw.number,
    status: fulfillmentState,
    total: typeof raw.vendor_total === 'string' ? raw.vendor_total : typeof raw.total === 'string' ? raw.total : null,
  };
}

async function getVendorPage(token: string | null, resource: 'orders' | 'products', page: number, perPage: number, signal?: AbortSignal, availability = 'all'): Promise<VendorPage<VendorProductSummary> | VendorPage<VendorOrderSummary>> {
  if (!token) throw new VendorApiError('unauthorized', 401);
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeout = setTimeout(() => controller.abort(), config.apiTimeoutMs);
  try {
      const response = await fetch(vendorUrl(resource, page, perPage, availability), {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401) throw new VendorApiError('unauthorized', response.status);
      if (response.status === 403) throw new VendorApiError('forbidden', response.status);
      throw new VendorApiError(response.status >= 500 ? 'unavailable' : 'invalid', response.status);
    }
    const body: unknown = await response.json();
    const values = parseItemArray(body);
    const bodyRecord = body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : null;
    const total = readPageHeader(response.headers.get('x-wp-total'), typeof bodyRecord?.total === 'number' ? bodyRecord.total : values.length);
    const totalPages = readPageHeader(response.headers.get('x-wp-totalpages'), typeof bodyRecord?.total_pages === 'number' ? bodyRecord.total_pages : values.length ? page : 0);
    if (resource === 'products') {
      const items = values.map(normalizeProduct).filter((item): item is VendorProductSummary => !!item);
      return { items, total, totalPages };
    }
    const items = values.map(normalizeOrder).filter((item): item is VendorOrderSummary => !!item);
    return { items, total, totalPages };
  } catch (error: unknown) {
    if (error instanceof VendorApiError) throw error;
    if (controller.signal.aborted) throw new VendorApiError(signal?.aborted ? 'cancelled' : 'unavailable');
    throw new VendorApiError('unavailable');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abortFromCaller);
  }
}

export function getVendorProducts(token: string | null, page = 1, perPage = 12, signal?: AbortSignal, availability = 'all') {
  return getVendorPage(token, 'products', page, perPage, signal, availability) as Promise<VendorPage<VendorProductSummary>>;
}

export async function updateVendorProductAvailability(token: string | null, id: number, enabled: boolean, signal?: AbortSignal) {
  if (!token) throw new VendorApiError('unauthorized', 401);
  if (!Number.isInteger(id) || id < 1 || typeof enabled !== 'boolean') throw new VendorApiError('invalid', 400);
  const response = await fetch(Platform.OS === 'web' ? `/api/galleryflora/vendor/products/${id}/availability` : `${new URL(config.apiBaseUrl).origin}/wp-json/galleryflora/v1/vendor/products/${id}/availability`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ enabled }),
    signal,
  });
  if (!response.ok) throw new VendorApiError(response.status === 401 ? 'unauthorized' : response.status === 403 ? 'forbidden' : response.status >= 500 ? 'unavailable' : 'invalid', response.status);
  const body = await response.json() as Record<string, unknown>;
  return normalizeProduct(body);
}

export function getVendorOrders(token: string | null, page = 1, perPage = 12, signal?: AbortSignal) {
  return getVendorPage(token, 'orders', page, perPage, signal) as Promise<VendorPage<VendorOrderSummary>>;
}

export async function transitionVendorOrder(token: string | null, id: number, action: VendorTransitionAction, signal?: AbortSignal): Promise<VendorOrderSummary> {
  if (!token) throw new VendorApiError('unauthorized', 401);
  if (!Number.isInteger(id) || id < 1 || !TRANSITION_ACTIONS.includes(action)) throw new VendorApiError('invalid', 400);
  const url = Platform.OS === 'web'
    ? `/api/galleryflora/vendor/orders/${id}/transition`
    : `${new URL(config.apiBaseUrl).origin}/wp-json/galleryflora/v1/vendor/orders/${id}/transition`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action }),
      signal,
    });
    if (!response.ok) throw new VendorApiError(response.status === 401 ? 'unauthorized' : response.status === 403 ? 'forbidden' : response.status >= 500 ? 'unavailable' : 'invalid', response.status);
    const order = normalizeOrder(await response.json());
    if (!order) throw new VendorApiError('invalid', response.status);
    return order;
  } catch (error: unknown) {
    if (error instanceof VendorApiError) throw error;
    throw new VendorApiError('unavailable');
  }
}
