import { config } from '@/src/constants/config';

export type AccountResource = 'orders' | 'addresses' | 'profile' | 'password';
const ADDRESS_FIELDS = ['first_name', 'last_name', 'company', 'address_1', 'address_2', 'city', 'state', 'postcode', 'country', 'phone'];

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

function resourcePath(resource: AccountResource, orderId?: number) {
  if (resource === 'orders' && orderId) return `/wp-json/galleryflora/v1/account/orders/${orderId}`;
  return `/wp-json/galleryflora/v1/account/${resource}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

async function readMutationBody(request: Request, resource: AccountResource): Promise<{ body?: string; response?: Response }> {
  let raw: unknown;
  try { raw = await request.json(); } catch { return { response: noStore({ message: 'Request body is invalid.' }, 400) }; }
  if (!isRecord(raw)) return { response: noStore({ message: 'Request body is invalid.' }, 400) };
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

export async function proxyAccountData(request: Request, resource: AccountResource, orderId?: number): Promise<Response> {
  const authorization = request.headers.get('authorization');
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) return noStore({ message: 'Authentication required.' }, 401);
  const allowed = resource === 'password' ? ['POST'] : resource === 'orders' ? ['GET'] : ['GET', 'PATCH'];
  if (!allowed.includes(request.method)) return noStore({ message: 'This account endpoint does not support that method.' }, 405);
  if (orderId !== undefined && (!Number.isInteger(orderId) || orderId < 1)) return noStore({ message: 'Order not found.' }, 404);

  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL(resourcePath(resource, orderId), new URL(config.apiBaseUrl).origin);
  if (resource === 'orders') {
    for (const key of ['page', 'per_page']) {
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
    if (!response.ok) return noStore({ message: errorMessage(response.status) }, response.status);
    const payload = await response.json();
    return noStore(payload, 200);
  } catch {
    return noStore({ message: controller.signal.aborted ? 'GalleryFlora account request timed out.' : 'GalleryFlora account data is unavailable.' }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
