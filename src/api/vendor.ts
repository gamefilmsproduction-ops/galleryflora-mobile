import { Platform } from 'react-native';

import { config } from '@/src/constants/config';

export type VendorProductSummary = {
  date: string | null;
  id: number;
  image: string | null;
  isInStock: boolean | null;
  name: string;
  price: string | null;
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
  currency: string | null;
  date: string | null;
  id: number;
  lineItems: VendorOrderLineSummary[];
  number: string;
  status: string;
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

function vendorUrl(resource: 'orders' | 'products', page: number, perPage: number): string {
  if (Platform.OS === 'web') return `/api/galleryflora/vendor/${resource}?page=${page}&per_page=${perPage}`;
  const origin = new URL(config.apiBaseUrl).origin;
  const path = resource === 'products' ? '/wp-json/dokan/v1/products' : '/wp-json/galleryflora/v1/vendor/orders';
  return `${origin}${path}?page=${page}&per_page=${perPage}`;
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

function normalizeProduct(value: unknown): VendorProductSummary | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const id = Number(raw.id);
  if (!Number.isInteger(id) || id <= 0 || typeof raw.name !== 'string') return null;
  return {
    date: typeof raw.date === 'string' ? raw.date : null,
    id,
    image: typeof raw.image === 'string' ? raw.image : null,
    isInStock: typeof raw.isInStock === 'boolean' ? raw.isInStock : null,
    name: raw.name,
    price: typeof raw.price === 'string' ? raw.price : null,
    slug: typeof raw.slug === 'string' ? raw.slug : null,
    status: typeof raw.status === 'string' ? raw.status : 'unknown',
    stockStatus: typeof raw.stockStatus === 'string' ? raw.stockStatus : 'unknown',
  };
}

function normalizeOrder(value: unknown): VendorOrderSummary | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const id = Number(raw.id);
  if (!Number.isInteger(id) || id <= 0 || typeof raw.number !== 'string') return null;
  const lineItems = Array.isArray(raw.lineItems) ? raw.lineItems : Array.isArray(raw.line_items) ? raw.line_items : [];
  const fulfillmentState = typeof raw.fulfillment_state === 'string' ? raw.fulfillment_state : null;
  return {
    currency: typeof raw.currency === 'string' ? raw.currency : null,
    date: typeof raw.date === 'string' ? raw.date : null,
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
    status: fulfillmentState ?? (typeof raw.status === 'string' ? raw.status : 'unknown'),
    total: typeof raw.vendor_total === 'string' ? raw.vendor_total : typeof raw.total === 'string' ? raw.total : null,
  };
}

async function getVendorPage(token: string | null, resource: 'orders' | 'products', page: number, perPage: number, signal?: AbortSignal): Promise<VendorPage<VendorProductSummary> | VendorPage<VendorOrderSummary>> {
  if (!token) throw new VendorApiError('unauthorized', 401);
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeout = setTimeout(() => controller.abort(), config.apiTimeoutMs);
  try {
    const response = await fetch(vendorUrl(resource, page, perPage), {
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
    const total = readPageHeader(response.headers.get('x-wp-total'), values.length);
    const totalPages = readPageHeader(response.headers.get('x-wp-totalpages'), values.length ? page : 0);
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

export function getVendorProducts(token: string | null, page = 1, perPage = 12, signal?: AbortSignal) {
  return getVendorPage(token, 'products', page, perPage, signal) as Promise<VendorPage<VendorProductSummary>>;
}

export function getVendorOrders(token: string | null, page = 1, perPage = 12, signal?: AbortSignal) {
  return getVendorPage(token, 'orders', page, perPage, signal) as Promise<VendorPage<VendorOrderSummary>>;
}
