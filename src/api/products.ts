import { apiGet } from '@/src/api/client';
import { mapWooProduct, mapWooVariation } from '@/src/mappers/products';
import type { AppProduct, AppVariation } from '@/src/types/models';
import { isWooProduct } from '@/src/types/woocommerce';

export type ProductQuery = {
  perPage?: number;
  page?: number;
  search?: string;
  categoryId?: number;
  categoryIds?: number[];
  orderBy?: 'date' | 'id' | 'include' | 'menu_order' | 'popularity' | 'price' | 'rating' | 'title';
  order?: 'asc' | 'desc';
  include?: number[];
  parentId?: number;
  type?: 'simple' | 'variable' | 'variation';
};

export async function getProducts(query: ProductQuery = {}, signal?: AbortSignal): Promise<AppProduct[]> {
  const response = await apiGet('/products', {
    query: {
      per_page: query.perPage ?? 20,
      page: query.page ?? 1,
      search: query.search,
      category: query.categoryIds?.length ? query.categoryIds.join(',') : query.categoryId,
      orderby: query.orderBy,
      order: query.order,
      include: query.include?.join(','),
      parent: query.parentId,
      type: query.type,
    },
    signal,
  });
  if (!Array.isArray(response) || !response.every(isWooProduct)) {
    throw new Error('GalleryFlora products response has an unexpected shape.');
  }
  return response.map(mapWooProduct);
}

export async function getProductVariations(parentId: number, signal?: AbortSignal): Promise<AppVariation[]> {
  const response = await apiGet('/products', {
    query: { parent: parentId, per_page: 100, type: 'variation' },
    signal,
  });
  if (!Array.isArray(response) || !response.every(isWooProduct)) {
    throw new Error('GalleryFlora variations response has an unexpected shape.');
  }
  return response.map(mapWooVariation);
}

export async function getProduct(id: number, signal?: AbortSignal): Promise<AppProduct> {
  const response = await apiGet(`/products/${id}`, { signal });
  if (!isWooProduct(response)) throw new Error('GalleryFlora product response has an unexpected shape.');
  return mapWooProduct(response);
}
