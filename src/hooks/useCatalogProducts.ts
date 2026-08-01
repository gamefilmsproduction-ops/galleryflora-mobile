import { useCallback, useEffect, useRef, useState } from 'react';

import { getCategories } from '@/src/api/categories';
import { clearApiCache } from '@/src/api/client';
import { getProducts, type ProductQuery } from '@/src/api/products';
import type { AppCategory, AppProduct } from '@/src/types/models';
import { collectCategorySubtreeIds, deduplicateProductsById } from '@/src/utils/categoryTree';

export type CatalogSort = 'popular' | 'newest' | 'price-asc' | 'price-desc' | 'rating';

type CatalogQuery = {
  categoryId: number | null;
  search: string;
  sort: CatalogSort;
};

const PAGE_SIZE = 20;

function getSortQuery(sort: CatalogSort): Pick<ProductQuery, 'orderBy' | 'order'> {
  if (sort === 'price-asc') return { orderBy: 'price', order: 'asc' };
  if (sort === 'price-desc') return { orderBy: 'price', order: 'desc' };
  if (sort === 'popular') return { orderBy: 'popularity', order: 'desc' };
  if (sort === 'rating') return { orderBy: 'rating', order: 'desc' };
  return { orderBy: 'date', order: 'desc' };
}

export function useCatalogProducts({ categoryId, search, sort }: CatalogQuery) {
  const [products, setProducts] = useState<AppProduct[]>([]);
  const [categories, setCategories] = useState<AppCategory[]>([]);
  const [status, setStatus] = useState<'loading' | 'success' | 'empty' | 'error'>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [requestKey, setRequestKey] = useState(0);
  const categoryIdsRef = useRef<number[]>(categoryId ? [categoryId] : []);

  const baseQuery = useCallback(
    (requestedPage: number): ProductQuery => ({
      perPage: PAGE_SIZE,
      page: requestedPage,
      categoryIds: categoryId ? categoryIdsRef.current : undefined,
      search: search.trim() || undefined,
      ...getSortQuery(sort),
    }),
    [categoryId, search, sort],
  );

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setStatus('loading');
      setMessage(null);
      setPage(1);
      categoryIdsRef.current = categoryId ? [categoryId] : [];
      try {
        let nextCategories: AppCategory[] = [];
        try {
          nextCategories = await getCategories(100, controller.signal);
        } catch (error: unknown) {
          if (controller.signal.aborted) throw error;
          // Categories enrich the catalog controls, but a transient category API failure
          // must not prevent the primary product request from rendering.
          nextCategories = [];
        }
        const subtreeIds = categoryId ? collectCategorySubtreeIds(nextCategories, categoryId) : [];
        categoryIdsRef.current = categoryId ? (subtreeIds.length ? subtreeIds : [categoryId]) : [];
        const nextProducts = await getProducts(baseQuery(1), controller.signal);
        if (controller.signal.aborted) return;
        setProducts(deduplicateProductsById(nextProducts));
        setCategories(nextCategories);
        setHasMore(nextProducts.length === PAGE_SIZE);
        setStatus(nextProducts.length ? 'success' : 'empty');
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        setProducts([]);
        setStatus('error');
        setMessage(error instanceof Error ? error.message : 'The catalog could not be loaded.');
      } finally {
        if (!controller.signal.aborted) setIsRefreshing(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [baseQuery, categoryId, requestKey]);

  const retry = useCallback(() => {
    clearApiCache();
    setRequestKey((key) => key + 1);
  }, []);

  const refresh = useCallback(() => {
    setIsRefreshing(true);
    clearApiCache();
    setRequestKey((key) => key + 1);
  }, []);

  const loadMore = useCallback(async () => {
    if (!hasMore || isLoadingMore || status !== 'success') return;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    setMessage(null);
    try {
      const nextProducts = await getProducts(baseQuery(nextPage));
      setProducts((current) => deduplicateProductsById([...current, ...nextProducts]));
      setPage(nextPage);
      setHasMore(nextProducts.length === PAGE_SIZE);
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : 'More products could not be loaded.');
    } finally {
      setIsLoadingMore(false);
    }
  }, [baseQuery, hasMore, isLoadingMore, page, status]);

  return {
    categories,
    hasMore,
    isLoadingMore,
    isRefreshing,
    loadMore,
    message,
    products,
    refresh,
    retry,
    status,
  };
}
