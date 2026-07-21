import { config } from '@/src/constants/config';
import { Platform } from 'react-native';

type QueryValue = string | number | boolean | null | undefined;
type RequestOptions = {
  query?: Record<string, QueryValue>;
  signal?: AbortSignal;
  bypassCache?: boolean;
};

type CacheEntry = { expiresAt: number; value: unknown };
const responseCache = new Map<string, CacheEntry>();

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const params = Object.entries(query ?? {})
    .filter((entry): entry is [string, Exclude<QueryValue, null | undefined>] => entry[1] != null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  const baseUrl = Platform.OS === 'web' ? '/api/galleryflora' : config.apiBaseUrl;
  return `${baseUrl}${normalizedPath}${params ? `?${params}` : ''}`;
}

export async function apiGet(path: string, options: RequestOptions = {}): Promise<unknown> {
  const url = buildUrl(path, options.query);
  const cached = responseCache.get(url);
  if (!options.bypassCache && cached && cached.expiresAt > Date.now()) return cached.value;

  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(options.signal?.reason);
  options.signal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeout = setTimeout(() => controller.abort('Request timed out'), config.apiTimeoutMs);

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new ApiError(`GalleryFlora API returned HTTP ${response.status}.`, response.status);
    const value: unknown = await response.json();
    responseCache.set(url, { expiresAt: Date.now() + config.cacheTtlMs, value });
    return value;
  } catch (error: unknown) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) {
      throw new ApiError(options.signal?.aborted ? 'Request cancelled.' : 'GalleryFlora API timed out.');
    }
    throw new ApiError(error instanceof Error ? error.message : 'GalleryFlora API request failed.');
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}

export function clearApiCache(): void {
  responseCache.clear();
}
