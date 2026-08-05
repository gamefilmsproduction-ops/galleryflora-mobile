export type ChatRole = 'buyer' | 'vendor';

export type ChatAttachment = {
  id: number;
  mime_type: 'image/jpeg' | 'image/png' | 'image/webp';
  byte_size: number;
  width: number | null;
  height: number | null;
};

export type ChatConversation = {
  id: number;
  order: { id: number; number: string; status: string; status_label: string };
  counterpart: { display_name: string; role: ChatRole };
  last_message: { id: number; body_preview: string; is_mine: boolean; created_at: string | null } | null;
  unread_count: number;
  status: string;
  updated_at: string | null;
};

export type ChatMessage = {
  id: number;
  body: string;
  is_mine: boolean;
  attachment_count: number;
  attachments: ChatAttachment[];
  created_at: string | null;
};

export type ChatImageCandidate = {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number;
  width?: number;
  height?: number;
  file?: File;
};

export type ChatImageUpload = {
  uri: string;
  mimeType: ChatAttachment['mime_type'];
  fileName: string;
  byteSize: number;
  file?: File;
};

export type ChatConversationPage = { items: ChatConversation[]; page: number; per_page: number; total: number; total_pages: number };
export type ChatMessagePage = { items: ChatMessage[]; has_more: boolean; next_before_id: number | null };
export type ChatReadResult = { last_read_message_id: number; unread_count: number };

export class ChatApiError extends Error {
  readonly status: number | undefined;
  readonly code: string | undefined;

  constructor(status?: number, code?: string) {
    super(code ?? 'chat_request_failed');
    this.name = 'ChatApiError';
    this.status = status;
    this.code = code;
  }
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function integer(value: unknown): number {
  const result = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(result) ? result : 0;
}

function requirePositive(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 1) throw new ChatApiError(400, `invalid_${label}`);
  return value;
}

function requirePage(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 1 || value > 50) throw new ChatApiError(400, `invalid_${label}`);
  return value;
}

function readCode(value: unknown): string | undefined {
  const code = record(value).code;
  return typeof code === 'string' && /^[a-z0-9_-]+$/i.test(code) ? code : undefined;
}

function normalizeConversation(value: unknown): ChatConversation {
  const raw = record(value);
  const order = record(raw.order);
  const counterpart = record(raw.counterpart);
  const id = integer(raw.id);
  const orderId = integer(order.id);
  const role = counterpart.role === 'buyer' || counterpart.role === 'vendor' ? counterpart.role : null;
  if (id < 1 || orderId < 1 || !role) throw new ChatApiError(502, 'invalid_chat_response');
  const lastRaw = raw.last_message === null ? null : record(raw.last_message);
  const lastMessage = lastRaw && integer(lastRaw.id) > 0 ? {
    body_preview: text(lastRaw.body_preview),
    created_at: typeof lastRaw.created_at === 'string' ? lastRaw.created_at : null,
    id: integer(lastRaw.id),
    is_mine: lastRaw.is_mine === true,
  } : null;
  return {
    counterpart: { display_name: text(counterpart.display_name, 'GalleryFlora user'), role },
    id,
    last_message: lastMessage,
    order: { id: orderId, number: text(order.number, String(orderId)), status: text(order.status, 'unknown'), status_label: text(order.status_label, 'Status unavailable') },
    status: text(raw.status, 'open'),
    unread_count: Math.max(0, integer(raw.unread_count)),
    updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : null,
  };
}

const CHAT_IMAGE_TYPES = new Set<ChatAttachment['mime_type']>(['image/jpeg', 'image/png', 'image/webp']);
const MAX_CHAT_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_CHAT_IMAGE_DIMENSION = 4096;
const MAX_CHAT_IMAGE_PIXELS = 4096 * 4096;

function chatImageType(value: unknown): ChatAttachment['mime_type'] | null {
  if (typeof value !== 'string') return null;
  const normalized = value.toLowerCase() === 'image/jpg' ? 'image/jpeg' : value.toLowerCase();
  return CHAT_IMAGE_TYPES.has(normalized as ChatAttachment['mime_type']) ? normalized as ChatAttachment['mime_type'] : null;
}

function normalizeAttachment(value: unknown): ChatAttachment {
  const raw = record(value);
  const id = integer(raw.id);
  const mimeType = chatImageType(raw.mime_type);
  const byteSize = integer(raw.byte_size);
  const width = raw.width === null ? null : integer(raw.width);
  const height = raw.height === null ? null : integer(raw.height);
  if (id < 1 || !mimeType || byteSize < 1 || (width !== null && width < 1) || (height !== null && height < 1)) {
    throw new ChatApiError(502, 'invalid_chat_response');
  }
  return { byte_size: byteSize, height, id, mime_type: mimeType, width };
}

function normalizeMessage(value: unknown): ChatMessage {
  const raw = record(value);
  const id = integer(raw.id);
  if (id < 1 || typeof raw.body !== 'string') throw new ChatApiError(502, 'invalid_chat_response');
  const attachments = Array.isArray(raw.attachments) ? raw.attachments.map(normalizeAttachment) : [];
  const attachmentCount = Math.max(0, integer(raw.attachment_count));
  if (attachmentCount !== attachments.length) throw new ChatApiError(502, 'invalid_chat_response');
  return { attachment_count: attachmentCount, attachments, body: raw.body, created_at: typeof raw.created_at === 'string' ? raw.created_at : null, id, is_mine: raw.is_mine === true };
}

async function request(token: string | null, path: string, init: RequestInit = {}): Promise<unknown> {
  if (!token) throw new ChatApiError(401, 'gfvw_auth_required');
  let response: Response;
  try {
    response = await fetch(`/api/galleryflora/account${path}`, {
      ...init,
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    });
  } catch {
    throw new ChatApiError(undefined, 'network');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new ChatApiError(response.status, readCode(payload));
  return payload;
}

export function createClientNonce(): string {
  const cryptoValue = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoValue?.randomUUID) return cryptoValue.randomUUID().slice(0, 64);
  return `gf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`.slice(0, 64);
}

export function chatErrorMessage(error: unknown): string {
  if (!(error instanceof ChatApiError)) return 'Connection problem. Please try again.';
  if (error.status === 401 || error.code === 'gfvw_auth_required') return 'Your session has expired. Please sign in again.';
  if (error.status === 404 || error.code === 'gfvw_chat_not_found') return 'This chat is unavailable.';
  if (error.status === 429 || error.code === 'gfvw_chat_rate_limited') return 'Too many messages were sent. Please wait and try again.';
  if (error.status === 413 || error.code === 'gfvw_image_too_large') return 'Choose an image no larger than 5 MB.';
  if (error.code === 'gfvw_unsupported_image_type') return 'Choose a JPEG, PNG, or WebP image.';
  if (error.code === 'gfvw_image_dimensions_invalid') return 'Choose an image no larger than 4096 by 4096 pixels.';
  if (error.code === 'gfvw_invalid_image') return 'The selected image could not be uploaded.';
  if (error.status === 409 || error.code === 'gfvw_nonce_conflict') return 'This image could not be sent safely. Choose it again to start a new upload.';
  if (error.status === 503 || error.code === 'gfvw_chat_unavailable') return 'Chat is temporarily unavailable.';
  if (error.code === 'network' || error.status === 502) return 'Connection problem. Please try again.';
  return 'The chat request could not be completed.';
}

function inferredImageType(candidate: ChatImageCandidate): ChatAttachment['mime_type'] | null {
  const declared = candidate.mimeType ?? candidate.file?.type;
  if (declared) return chatImageType(declared);
  const path = (candidate.fileName || candidate.uri).split(/[?#]/, 1)[0].toLowerCase();
  if (path.endsWith('.jpg') || path.endsWith('.jpeg')) return 'image/jpeg';
  if (path.endsWith('.png')) return 'image/png';
  if (path.endsWith('.webp')) return 'image/webp';
  return null;
}

export async function prepareChatImage(candidate: ChatImageCandidate): Promise<ChatImageUpload> {
  const uri = typeof candidate.uri === 'string' ? candidate.uri.trim() : '';
  if (!uri) throw new ChatApiError(400, 'gfvw_invalid_image');
  const mimeType = inferredImageType(candidate);
  if (!mimeType) throw new ChatApiError(400, 'gfvw_unsupported_image_type');
  if ((candidate.width ?? 0) > MAX_CHAT_IMAGE_DIMENSION || (candidate.height ?? 0) > MAX_CHAT_IMAGE_DIMENSION || (candidate.width ?? 0) * (candidate.height ?? 0) > MAX_CHAT_IMAGE_PIXELS) {
    throw new ChatApiError(400, 'gfvw_image_dimensions_invalid');
  }
  let byteSize = candidate.file?.size ?? candidate.fileSize ?? 0;
  if (!Number.isFinite(byteSize) || byteSize < 1) {
    try { byteSize = (await fetch(uri).then((response) => response.blob())).size; } catch { throw new ChatApiError(400, 'gfvw_invalid_image'); }
  }
  if (byteSize < 1) throw new ChatApiError(400, 'gfvw_invalid_image');
  if (byteSize > MAX_CHAT_IMAGE_BYTES) throw new ChatApiError(413, 'gfvw_image_too_large');
  const extension = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  return { byteSize, file: candidate.file, fileName: `galleryflora-chat-image.${extension}`, mimeType, uri };
}

export function privateChatAttachmentUrl(conversationId: number, attachmentId: number): string {
  requirePositive(conversationId, 'conversation_id');
  requirePositive(attachmentId, 'attachment_id');
  return `/api/galleryflora/account/chats/${conversationId}/attachments/${attachmentId}`;
}

export async function openOrderChat(token: string | null, orderId: number): Promise<ChatConversation> {
  requirePositive(orderId, 'order_id');
  return normalizeConversation(await request(token, `/orders/${orderId}/chat`, { body: '{}', headers: { 'Content-Type': 'application/json' }, method: 'POST' }));
}

export async function listChats(token: string | null, page = 1, perPage = 20): Promise<ChatConversationPage> {
  requirePage(page, 'page');
  requirePage(perPage, 'per_page');
  const body = record(await request(token, `/chats?page=${page}&per_page=${perPage}`));
  const rawItems = Array.isArray(body.items) ? body.items : [];
  return { items: rawItems.map(normalizeConversation), page: integer(body.page) || page, per_page: integer(body.per_page) || perPage, total: Math.max(0, integer(body.total)), total_pages: Math.max(0, integer(body.total_pages)) };
}

export async function listMessages(token: string | null, conversationId: number, beforeId = 0, perPage = 50): Promise<ChatMessagePage> {
  requirePositive(conversationId, 'conversation_id');
  if (!Number.isInteger(beforeId) || beforeId < 0) throw new ChatApiError(400, 'invalid_before_id');
  requirePage(perPage, 'per_page');
  const query = beforeId > 0 ? `?before_id=${beforeId}&per_page=${perPage}` : `?per_page=${perPage}`;
  const body = record(await request(token, `/chats/${conversationId}/messages${query}`));
  const rawItems = Array.isArray(body.items) ? body.items : [];
  return { has_more: body.has_more === true, items: rawItems.map(normalizeMessage), next_before_id: body.next_before_id === null ? null : Math.max(0, integer(body.next_before_id)) || null };
}

export async function sendMessage(token: string | null, conversationId: number, value: string, clientNonce = createClientNonce()): Promise<ChatMessage> {
  requirePositive(conversationId, 'conversation_id');
  if (typeof value !== 'string' || !value.trim() || value.length > 4000) throw new ChatApiError(400, 'gfvw_invalid_message');
  const nonce = clientNonce.trim();
  if (!nonce || nonce.length > 64) throw new ChatApiError(400, 'gfvw_invalid_message');
  return normalizeMessage(await request(token, `/chats/${conversationId}/messages`, { body: JSON.stringify({ text: value, client_nonce: nonce }), headers: { 'Content-Type': 'application/json' }, method: 'POST' }));
}

export async function sendImageMessage(token: string | null, conversationId: number, image: ChatImageUpload, caption = '', clientNonce = createClientNonce()): Promise<ChatMessage> {
  requirePositive(conversationId, 'conversation_id');
  if (!image.uri || !CHAT_IMAGE_TYPES.has(image.mimeType) || image.byteSize < 1 || image.byteSize > MAX_CHAT_IMAGE_BYTES || caption.length > 4000) {
    throw new ChatApiError(400, 'gfvw_invalid_image');
  }
  const nonce = clientNonce.trim();
  if (!nonce || nonce.length > 64) throw new ChatApiError(400, 'gfvw_invalid_message');
  const form = new FormData();
  if (image.file) {
    form.append('image', image.file, image.fileName);
  } else {
    const nativeFile = { name: image.fileName, type: image.mimeType, uri: image.uri } as unknown as Blob;
    form.append('image', nativeFile);
  }
  form.append('client_nonce', nonce);
  if (caption) form.append('text', caption);
  return normalizeMessage(await request(token, `/chats/${conversationId}/image-messages`, { body: form, method: 'POST' }));
}

export async function markChatRead(token: string | null, conversationId: number, lastReadMessageId: number): Promise<ChatReadResult> {
  requirePositive(conversationId, 'conversation_id');
  if (!Number.isInteger(lastReadMessageId) || lastReadMessageId < 0) throw new ChatApiError(400, 'invalid_message_id');
  const body = record(await request(token, `/chats/${conversationId}/read`, { body: JSON.stringify({ last_read_message_id: lastReadMessageId }), headers: { 'Content-Type': 'application/json' }, method: 'POST' }));
  const cursor = integer(body.last_read_message_id);
  if (cursor < 0) throw new ChatApiError(502, 'invalid_chat_response');
  return { last_read_message_id: cursor, unread_count: Math.max(0, integer(body.unread_count)) };
}
