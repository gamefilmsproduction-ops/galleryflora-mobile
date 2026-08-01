import { useCallback, useEffect, useState } from 'react';

import { getCategories } from '@/src/api/categories';
import { clearApiCache } from '@/src/api/client';
import { getProducts } from '@/src/api/products';
import type { AppCategory, AppProduct } from '@/src/types/models';

type HomeState = {
  status: 'loading' | 'success' | 'empty' | 'error';
  products: AppProduct[];
  categories: AppCategory[];
  message: string | null;
};

const initialState: HomeState = {
  status: 'loading',
  products: [],
  categories: [],
  message: null,
};

export function useHomeData() {
  const [state, setState] = useState<HomeState>(initialState);
  const [requestKey, setRequestKey] = useState(0);

  const retry = useCallback(() => {
    clearApiCache();
    setState(initialState);
    setRequestKey((key) => key + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const products = await getProducts({ perPage: 8, orderBy: 'popularity', order: 'desc' }, controller.signal);
        let categories: AppCategory[] = [];
        try {
          categories = await getCategories(100, controller.signal);
        } catch (categoryError: unknown) {
          if (controller.signal.aborted) throw categoryError;
          // Category data is supplementary; keep the marketplace visible when it is temporarily unavailable.
          categories = [];
        }
        if (controller.signal.aborted) return;
        setState({
          status: products.length || categories.length ? 'success' : 'empty',
          products,
          categories,
          message: null,
        });
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        setState({
          status: 'error',
          products: [],
          categories: [],
          message: error instanceof Error ? error.message : 'The marketplace could not be loaded.',
        });
      }
    }

    void load();
    return () => controller.abort();
  }, [requestKey]);

  return { ...state, retry };
}
