export const config = {
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://galleryflora.eu/wp-json/wc/store/v1',
  apiTimeoutMs: 15_000,
  cacheTtlMs: 5 * 60_000,
  initialProductsPerPage: 6,
  initialCategoriesPerPage: 12,
} as const;
