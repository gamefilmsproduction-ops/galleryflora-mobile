import { apiGet } from '@/src/api/client';
import { mapWooCategory } from '@/src/mappers/categories';
import type { AppCategory } from '@/src/types/models';
import { isWooCategory } from '@/src/types/woocommerce';

export async function getCategories(perPage = 100, signal?: AbortSignal): Promise<AppCategory[]> {
  const response = await apiGet('/products/categories', {
    query: { hide_empty: false, per_page: perPage },
    signal,
  });
  if (!Array.isArray(response) || !response.every(isWooCategory)) {
    throw new Error('GalleryFlora categories response has an unexpected shape.');
  }
  return response.map(mapWooCategory);
}
