import { useCallback, useEffect, useState } from 'react';

import { clearApiCache } from '@/src/api/client';
import { getProducts } from '@/src/api/products';
import { useFavorites } from '@/src/context/FavoritesContext';
import type { AppProduct } from '@/src/types/models';

type FavoriteProductsState = {
  products: AppProduct[];
  status: 'loading' | 'success' | 'empty' | 'error';
  message: string | null;
};

const initialState: FavoriteProductsState = { message: null, products: [], status: 'loading' };

export function useFavoriteProducts() {
  const { favoriteIds, isHydrated, removeFavorites } = useFavorites();
  const [state, setState] = useState<FavoriteProductsState>(initialState);
  const [requestKey, setRequestKey] = useState(0);
  const retry = useCallback(() => {
    clearApiCache();
    setState(initialState);
    setRequestKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!isHydrated || !favoriteIds.length) return;
    const controller = new AbortController();
    async function load() {
      try {
        const products = await getProducts({
          include: favoriteIds,
          orderBy: 'include',
          perPage: Math.min(100, favoriteIds.length),
        }, controller.signal);
        if (controller.signal.aborted) return;
        const byId = new Map(products.map((product) => [product.id, product]));
        const ordered = favoriteIds.map((id) => byId.get(id)).filter((product): product is AppProduct => !!product);
        const removedIds = favoriteIds.filter((id) => !byId.has(id));
        if (removedIds.length) removeFavorites(removedIds);
        setState({ message: null, products: ordered, status: ordered.length ? 'success' : 'empty' });
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        setState({
          message: error instanceof Error ? error.message : 'Favorite products could not be loaded.',
          products: [],
          status: 'error',
        });
      }
    }
    void load();
    return () => controller.abort();
  }, [favoriteIds, isHydrated, removeFavorites, requestKey]);

  if (!isHydrated) return { ...initialState, retry };
  if (!favoriteIds.length) return { message: null, products: [] as AppProduct[], retry, status: 'empty' as const };
  return { ...state, products: state.products.filter((product) => favoriteIds.includes(product.id)), retry };
}
