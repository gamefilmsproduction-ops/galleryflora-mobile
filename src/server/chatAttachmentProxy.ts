import { config } from '@/src/constants/config';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const SAFE_ERROR_STATUSES = new Set([400, 401, 404, 409, 413, 429, 503]);

function noStore(body: unknown, status: number) {
  return Response.json(body, { headers: { 'Cache-Control': 'private, no-store' }, status });
}

function validId(value: number) {
  return Number.isInteger(value) && value > 0;
}

function authorizationHeader(request: Request) {
  const authorization = request.headers.get('authorization');
  return authorization && /^Bearer\s+\S+$/i.test(authorization) ? authorization : null;
}

function safeErrorMessage(status: number) {
  if (status === 401) return 'Authentication required.';
  if (status === 404) return 'This chat attachment is unavailable.';
  if (status === 409) return 'This image request conflicts with an existing message.';
  if (status === 413) return 'The selected image is too large.';
  if (status === 429) return 'Too many images were sent. Please wait and try again.';
  if (status >= 500) return 'Chat images are temporarily unavailable.';
  return 'The image request is invalid.';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

async function safeUpstreamError(response: Response) {
  let payload: unknown = null;
  try { payload = await response.json(); } catch { /* sanitized fallback below */ }
  const rawCode = isRecord(payload) && typeof payload.code === 'string' ? payload.code : '';
  const code = /^[a-z0-9_-]+$/i.test(rawCode) ? rawCode : undefined;
  const status = SAFE_ERROR_STATUSES.has(response.status) ? response.status : response.status >= 500 ? 503 : 400;
  return noStore({ code, message: safeErrorMessage(status) }, status);
}

function upstreamUrl(path: string) {
  return new URL(`/wp-json/galleryflora/v1/account${path}`, new URL(config.apiBaseUrl).origin);
}

export async function proxyChatImageUpload(request: Request, conversationId: number): Promise<Response> {
  const authorization = authorizationHeader(request);
  if (!authorization) return noStore({ message: 'Authentication required.' }, 401);
  if (request.method !== 'POST') return noStore({ message: 'This chat endpoint does not support that method.' }, 405);
  if (!validId(conversationId)) return noStore({ message: 'This chat is unavailable.' }, 404);

  let incoming: Awaited<ReturnType<Request['formData']>>;
  try { incoming = await request.formData(); } catch { return noStore({ code: 'gfvw_invalid_image', message: 'The image request is invalid.' }, 400); }

  const entries = Array.from((incoming as unknown as { entries: () => IterableIterator<[string, string | Blob]> }).entries());
  const keys = entries.map(([key]) => key);
  if (keys.some((key) => !['image', 'client_nonce', 'text'].includes(key))) {
    return noStore({ code: 'gfvw_invalid_image', message: 'The image request is invalid.' }, 400);
  }
  const images = incoming.getAll('image');
  const nonces = incoming.getAll('client_nonce');
  const captions = incoming.getAll('text');
  const image = images[0];
  const nonce = nonces[0];
  const caption = captions[0] ?? '';
  if (images.length !== 1 || !(image instanceof Blob) || image.size < 1 || image.size > MAX_IMAGE_BYTES || !ALLOWED_IMAGE_TYPES.has(image.type)) {
    return noStore({ code: image instanceof Blob && image.size > MAX_IMAGE_BYTES ? 'gfvw_image_too_large' : 'gfvw_invalid_image', message: image instanceof Blob && image.size > MAX_IMAGE_BYTES ? 'The selected image is too large.' : 'A valid image is required.' }, image instanceof Blob && image.size > MAX_IMAGE_BYTES ? 413 : 400);
  }
  if (nonces.length !== 1 || typeof nonce !== 'string' || !nonce.trim() || nonce.trim().length > 64 || captions.length > 1 || typeof caption !== 'string' || caption.length > 4000) {
    return noStore({ code: 'gfvw_invalid_message', message: 'The image message is invalid.' }, 400);
  }

  const outgoing = new FormData();
  const uploadedName = 'name' in image && typeof image.name === 'string' && image.name ? image.name : 'galleryflora-chat-image';
  outgoing.append('image', image, uploadedName);
  outgoing.append('client_nonce', nonce.trim());
  if (caption) outgoing.append('text', caption);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.apiTimeoutMs);
  try {
    const response = await fetch(upstreamUrl(`/chats/${conversationId}/image-messages`), {
      body: outgoing,
      headers: { Accept: 'application/json', Authorization: authorization },
      method: 'POST',
      signal: controller.signal,
    });
    if (!response.ok) return safeUpstreamError(response);
    const payload = await response.json();
    return noStore(payload, response.status);
  } catch {
    return noStore({ message: 'Chat images are temporarily unavailable.' }, 502);
  } finally {
    clearTimeout(timeout);
  }
}

export async function proxyChatAttachment(request: Request, conversationId: number, attachmentId: number): Promise<Response> {
  const authorization = authorizationHeader(request);
  if (!authorization) return noStore({ message: 'Authentication required.' }, 401);
  if (request.method !== 'GET') return noStore({ message: 'This chat endpoint does not support that method.' }, 405);
  if (!validId(conversationId) || !validId(attachmentId)) return noStore({ message: 'This chat attachment is unavailable.' }, 404);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.apiTimeoutMs);
  try {
    const response = await fetch(upstreamUrl(`/chats/${conversationId}/attachments/${attachmentId}`), {
      headers: { Accept: 'image/jpeg, image/png, image/webp', Authorization: authorization },
      signal: controller.signal,
    });
    if (!response.ok) return safeUpstreamError(response);
    const mimeType = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() ?? '';
    const declaredSizeHeader = response.headers.get('content-length');
    const declaredSize = declaredSizeHeader === null ? null : Number(declaredSizeHeader);
    if (!ALLOWED_IMAGE_TYPES.has(mimeType) || (declaredSize !== null && (!Number.isFinite(declaredSize) || declaredSize < 1 || declaredSize > MAX_IMAGE_BYTES))) {
      return noStore({ message: 'This chat attachment is unavailable.' }, 404);
    }
    const body = await response.arrayBuffer();
    if (body.byteLength < 1 || body.byteLength > MAX_IMAGE_BYTES) return noStore({ message: 'This chat attachment is unavailable.' }, 404);
    return new Response(body, {
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Length': String(body.byteLength),
        'Content-Type': mimeType,
        'X-Content-Type-Options': 'nosniff',
      },
      status: 200,
    });
  } catch {
    return noStore({ message: 'Chat images are temporarily unavailable.' }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
