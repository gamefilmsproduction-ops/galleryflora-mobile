import { config } from '@/src/constants/config';

export type AccountResource = 'orders' | 'addresses' | 'profile' | 'password' | 'chatOpen' | 'chatList' | 'chatMessages' | 'chatRead';
const ADDRESS_FIELDS = ['first_name', 'last_name', 'company', 'address_1', 'address_2', 'city', 'state', 'postcode', 'country', 'phone'];
const CHAT_RESOURCES: AccountResource[] = ['chatOpen', 'chatList', 'chatMessages', 'chatRead'];
const CHAT_STATUS_CODES = [400, 401, 404, 429, 503];

function noStore(body: unknown, status: number) {
  return Response.json(body, { headers: { 'Cache-Control': 'private, no-store' }, status });
}

function errorMessage(status: number) {
  if (status === 401) return 'Authentication required.';
  if (status === 403) return 'Buyer access is not permitted.';
  if (status === 404) return 'The requested account resource was not found.';
  if (status === 422) return 'Please check the submitted account details.';
  if (status >= 500) return 'GalleryFlora account data is temporarily unavailable.';
  return 'Account data could not be loaded.';
}

function chatErrorMessage(status: number) {
  if (status === 401) return 'Authentication required.';
  if (status === 404) return 'This chat is unavailable.';
  if (status === 429) return 'Too many messages were sent. Please wait and try again.';
  if (status >= 500) return 'Chat is temporarily unavailable.';
  return 'The chat request is invalid.';
}

function resourcePath(resource: AccountResource, orderId?: number) {
  if (resource === 'orders' && orderId) return `/wp-json/galleryflora/v1/account/orders/${orderId}`;
  if (resource === 'chatOpen' && orderId) return `/wp-json/galleryflora/v1/account/orders/${orderId}/chat`;
  if (resource === 'chatMessages' && orderId) return `/wp-json/galleryflora/v1/account/chats/${orderId}/messages`;
  if (resource === 'chatRead' && orderId) return `/wp-json/galleryflora/v1/account/chats/${orderId}/read`;
  if (resource === 'chatList') return '/wp-json/galleryflora/v1/account/chats';
  return `/wp-json/galleryflora/v1/account/${resource}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

async function readMutationBody(request: Request, resource: AccountResource): Promise<{ body?: string; response?: Response }> {
  let raw: unknown;
  let rawText: string;
  try { rawText = await request.text(); } catch { return { response: noStore({ message: 'Request body is invalid.' }, 400) }; }
  if (!rawText.trim()) {
    return resource === 'chatOpen' ? { body: '{}' } : { response: noStore({ message: 'Request body is invalid.' }, 400) };
  }
  try { raw = JSON.parse(rawText) as unknown; } catch { return { response: noStore({ message: 'Request body is invalid.' }, 400) }; }
  if (!isRecord(raw)) return { response: noStore({ message: 'Request body is invalid.' }, 400) };
  if (resource === 'chatOpen') {
    if (Object.keys(raw).length) return { response: noStore({ message: 'Chat request body is invalid.' }, 400) };
    return { body: '{}' };
  }
  if (resource === 'chatMessages') {
    const keys = Object.keys(raw);
    if (keys.some((key) => !['text', 'client_nonce'].includes(key)) || typeof raw.text !== 'string' || !raw.text.trim() || raw.text.length > 4000) {
      return { response: noStore({ message: 'A valid text message is required.', code: 'gfvw_invalid_message' }, 400) };
    }
    const sanitized: Record<string, string> = { text: raw.text };
    if (raw.client_nonce !== undefined) {
      if (typeof raw.client_nonce !== 'string' || raw.client_nonce.trim().length > 64) return { response: noStore({ message: 'The message is invalid.', code: 'gfvw_invalid_message' }, 400) };
      sanitized.client_nonce = raw.client_nonce.trim();
    }
    return { body: JSON.stringify(sanitized) };
  }
  if (resource === 'chatRead') {
    if (Object.keys(raw).length !== 1 || typeof raw.last_read_message_id !== 'number' || !Number.isInteger(raw.last_read_message_id) || raw.last_read_message_id < 0) {
      return { response: noStore({ message: 'The read cursor is invalid.', code: 'gfvw_invalid_message' }, 400) };
    }
    return { body: JSON.stringify({ last_read_message_id: raw.last_read_message_id }) };
  }
  if (resource === 'addresses') {
    const sanitized: Record<string, Record<string, string>> = {};
    for (const group of ['billing', 'shipping']) {
      if (raw[group] === undefined) continue;
      if (!isRecord(raw[group])) return { response: noStore({ message: 'Address data is invalid.' }, 422) };
      const values = raw[group] as Record<string, unknown>;
      const output: Record<string, string> = {};
      for (const [field, value] of Object.entries(values)) {
        if (!ADDRESS_FIELDS.includes(field) || typeof value !== 'string') return { response: noStore({ message: 'Address field is not supported.' }, 422) };
        output[field] = value.trim();
      }
      sanitized[group] = output;
    }
    if (!Object.keys(sanitized).length) return { response: noStore({ message: 'Address data is invalid.' }, 422) };
    return { body: JSON.stringify(sanitized) };
  }
  if (resource === 'profile') {
    const allowed = ['first_name', 'last_name', 'display_name'];
    const sanitized: Record<string, string> = {};
    for (const [field, value] of Object.entries(raw)) {
      if (!allowed.includes(field) || typeof value !== 'string') return { response: noStore({ message: 'Profile field is not supported.' }, 422) };
      sanitized[field] = value.trim();
    }
    if (!Object.keys(sanitized).length) return { response: noStore({ message: 'Profile data is invalid.' }, 422) };
    return { body: JSON.stringify(sanitized) };
  }
  const passwordKeys = ['current_password', 'new_password', 'confirm_password'];
  if (Object.keys(raw).length !== passwordKeys.length || passwordKeys.some((key) => typeof raw[key] !== 'string') || Object.keys(raw).some((key) => !passwordKeys.includes(key))) {
    return { response: noStore({ message: 'Password data is invalid.' }, 422) };
  }
  return { body: JSON.stringify(raw) };
}

async function chatErrorResponse(response: Response) {
  let payload: unknown = null;
  try { payload = await response.json(); } catch { /* sanitized fallback below */ }
  const rawCode = isRecord(payload) && typeof payload.code === 'string' ? payload.code : '';
  const code = /^[a-z0-9_-]+$/i.test(rawCode) ? rawCode : undefined;
  const status = CHAT_STATUS_CODES.includes(response.status) ? response.status : response.status >= 500 ? 503 : 400;
  return noStore({ code, message: chatErrorMessage(status) }, status);
}

export async function proxyAccountData(request: Request, resource: AccountResource, orderId?: number): Promise<Response> {
  const authorization = request.headers.get('authorization');
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) return noStore({ message: 'Authentication required.' }, 401);
  const allowed = resource === 'password' || resource === 'chatOpen' || resource === 'chatRead'
    ? ['POST']
    : resource === 'orders' || resource === 'chatList'
      ? ['GET']
      : resource === 'chatMessages'
        ? ['GET', 'POST']
        : ['GET', 'PATCH'];
  if (!allowed.includes(request.method)) return noStore({ message: 'This account endpoint does not support that method.' }, 405);
  if (orderId !== undefined && (!Number.isInteger(orderId) || orderId < 1)) return noStore({ message: 'Order not found.' }, 404);

  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL(resourcePath(resource, orderId), new URL(config.apiBaseUrl).origin);
  if (resource === 'orders' || resource === 'chatList' || resource === 'chatMessages') {
    const queryKeys = resource === 'chatMessages' ? ['before_id', 'per_page'] : ['page', 'per_page'];
    for (const key of queryKeys) {
      const value = incomingUrl.searchParams.get(key);
      if (value) upstreamUrl.searchParams.set(key, value);
    }
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.apiTimeoutMs);
  try {
    const headers: HeadersInit = { Accept: 'application/json', Authorization: authorization };
    let body: string | undefined;
    if (request.method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      const parsed = await readMutationBody(request, resource);
      if (parsed.response) return parsed.response;
      body = parsed.body;
    }
    const response = await fetch(upstreamUrl, { body, headers, method: request.method, signal: controller.signal });
    if (!response.ok) return CHAT_RESOURCES.includes(resource) ? await chatErrorResponse(response) : noStore({ message: errorMessage(response.status) }, response.status);
    const payload = await response.json();
    return noStore(payload, response.status);
  } catch {
    return noStore({ message: CHAT_RESOURCES.includes(resource) ? 'Chat is temporarily unavailable.' : controller.signal.aborted ? 'GalleryFlora account request timed out.' : 'GalleryFlora account data is unavailable.' }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
