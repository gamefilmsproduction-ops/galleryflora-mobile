import { Platform } from 'react-native';

import { config } from '@/src/constants/config';

export type BuyerOrderItem = { id: number; productId: number; name: string; quantity: number; total: string; image: string | null };
export type BuyerOrderSummary = { id: number; number: string; date: string | null; status: string; statusLabel: string; total: string; currency: string; itemCount: number; items: BuyerOrderItem[]; shippingMethod?: string; paymentMethod?: string; billing?: BuyerAddress; shipping?: BuyerAddress };
export type BuyerAddress = Record<string, string>;
export type BuyerProfile = { firstName: string; lastName: string; displayName: string; email: string; username: string };
export type BuyerPage = { items: BuyerOrderSummary[]; total: number; totalPages: number };

export class BuyerApiError extends Error {
  readonly status?: number;
  constructor(status?: number) { super('buyer_api_error'); this.name = 'BuyerApiError'; this.status = status; }
}

function endpoint(path: string) {
  return Platform.OS === 'web' ? `/api/galleryflora/account${path}` : `${new URL(config.apiBaseUrl).origin}/wp-json/galleryflora/v1/account${path}`;
}

async function request(token: string | null, path: string, init?: RequestInit) {
  if (!token) throw new BuyerApiError(401);
  let response: Response;
  try {
    response = await fetch(endpoint(path), { ...init, headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) } });
  } catch { throw new BuyerApiError(); }
  if (!response.ok) throw new BuyerApiError(response.status);
  return response.json() as Promise<unknown>;
}

function record(value: unknown): Record<string, unknown> { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}; }
function text(value: unknown): string { return typeof value === 'string' ? value : ''; }
function number(value: unknown): number { const result = Number(value); return Number.isFinite(result) ? Math.trunc(result) : 0; }

function normalizeAddress(value: unknown): BuyerAddress {
  const raw = record(value);
  return Object.fromEntries(Object.entries(raw).map(([key, item]) => [key, text(item)]));
}

function normalizeOrder(value: unknown): BuyerOrderSummary | null {
  const raw = record(value);
  const id = number(raw.id);
  if (id < 1) return null;
  const items = Array.isArray(raw.items) ? raw.items.flatMap((item) => {
    const line = record(item);
    if (!text(line.name)) return [];
    return [{ id: number(line.id), productId: number(line.product_id), name: text(line.name), quantity: Math.max(1, number(line.quantity)), total: text(line.total), image: text(line.image) || null }];
  }) : [];
  return { billing: raw.billing ? normalizeAddress(raw.billing) : undefined, currency: text(raw.currency), date: text(raw.date) || null, id, itemCount: number(raw.item_count) || items.length, items, number: text(raw.number) || String(id), paymentMethod: raw.payment_method ? text(raw.payment_method) : undefined, shipping: raw.shipping ? normalizeAddress(raw.shipping) : undefined, shippingMethod: raw.shipping_method ? text(raw.shipping_method) : undefined, status: text(raw.status) || 'unknown', statusLabel: text(raw.status_label) || 'Status unavailable', total: text(raw.total) };
}

export async function getBuyerOrders(token: string | null, page = 1, perPage = 12): Promise<BuyerPage> {
  const body = record(await request(token, `/orders?page=${page}&per_page=${perPage}`));
  const values = Array.isArray(body.items) ? body.items : [];
  return { items: values.map(normalizeOrder).filter((item): item is BuyerOrderSummary => !!item), total: number(body.total), totalPages: number(body.total_pages) };
}

export async function getBuyerOrder(token: string | null, id: number) {
  const order = normalizeOrder(await request(token, `/orders/${id}`));
  if (!order) throw new BuyerApiError(502);
  return order;
}

export async function getBuyerAddresses(token: string | null) { const body = record(await request(token, '/addresses')); return { billing: normalizeAddress(body.billing), shipping: normalizeAddress(body.shipping) }; }
export async function updateBuyerAddresses(token: string | null, payload: { billing?: BuyerAddress; shipping?: BuyerAddress }) { const body = record(await request(token, '/addresses', { body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' }, method: 'PATCH' })); return { billing: normalizeAddress(body.billing), shipping: normalizeAddress(body.shipping) }; }
export async function getBuyerProfile(token: string | null) { return normalizeProfile(await request(token, '/profile')); }
export async function updateBuyerProfile(token: string | null, payload: Partial<Pick<BuyerProfile, 'firstName' | 'lastName' | 'displayName'>>) { return normalizeProfile(await request(token, '/profile', { body: JSON.stringify({ first_name: payload.firstName, last_name: payload.lastName, display_name: payload.displayName }), headers: { 'Content-Type': 'application/json' }, method: 'PATCH' })); }
export async function updateBuyerPassword(token: string | null, payload: { currentPassword: string; newPassword: string; confirmPassword: string }) { await request(token, '/password', { body: JSON.stringify({ current_password: payload.currentPassword, new_password: payload.newPassword, confirm_password: payload.confirmPassword }), headers: { 'Content-Type': 'application/json' }, method: 'POST' }); }

function normalizeProfile(value: unknown): BuyerProfile {
  const raw = record(value);
  return { displayName: text(raw.display_name), email: text(raw.email), firstName: text(raw.first_name), lastName: text(raw.last_name), username: text(raw.username) };
}
