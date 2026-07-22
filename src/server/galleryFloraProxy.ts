import { config } from '@/src/constants/config';

const allowedQueryParameters = new Set([
  'per_page',
  'page',
  'search',
  'category',
  'orderby',
  'order',
  'include',
  'hide_empty',
  'parent',
  'type',
]);

export async function proxyGalleryFlora(request: Request, upstreamPath: string): Promise<Response> {
  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL(`${config.apiBaseUrl}${upstreamPath}`);

  incomingUrl.searchParams.forEach((value, key) => {
    if (allowedQueryParameters.has(key)) upstreamUrl.searchParams.set(key, value);
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.apiTimeoutMs);

  try {
    const upstreamResponse = await fetch(upstreamUrl, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const body = await upstreamResponse.arrayBuffer();
    return new Response(body, {
      status: upstreamResponse.status,
      headers: {
        'Cache-Control': 'public, max-age=30, s-maxage=60',
        'Content-Type': upstreamResponse.headers.get('content-type') ?? 'application/json',
        'X-WP-Total': upstreamResponse.headers.get('x-wp-total') ?? '',
        'X-WP-TotalPages': upstreamResponse.headers.get('x-wp-totalpages') ?? '',
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Upstream request failed.';
    return Response.json({ message }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
