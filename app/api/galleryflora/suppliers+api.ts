import { config } from '@/src/constants/config';

const allowedQueryParameters = new Set([
  'featured',
  'order',
  'orderby',
  'page',
  'per_page',
  'search',
  'status',
]);

export async function GET(request: Request): Promise<Response> {
  const incomingUrl = new URL(request.url);
  const storeId = incomingUrl.searchParams.get('store_id');
  const includeProducts = incomingUrl.searchParams.get('include_products') === 'true';

  if (storeId && !/^\d+$/.test(storeId)) {
    return Response.json({ message: 'Invalid supplier id.' }, { status: 400 });
  }
  if (includeProducts && !storeId) {
    return Response.json({ message: 'Supplier id is required for products.' }, { status: 400 });
  }

  const galleryFloraOrigin = new URL(config.apiBaseUrl).origin;
  const upstreamPath = storeId
    ? `/wp-json/dokan/v1/stores/${storeId}${includeProducts ? '/products' : ''}`
    : '/wp-json/dokan/v1/stores';
  const upstreamUrl = new URL(upstreamPath, galleryFloraOrigin);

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
    const message = error instanceof Error ? error.message : 'Supplier request failed.';
    return Response.json({ message }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
