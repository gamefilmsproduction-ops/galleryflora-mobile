import { useCallback, useEffect, useState } from 'react';

import { getCategories } from '@/src/api/categories';
import { clearApiCache } from '@/src/api/client';
import { getProducts } from '@/src/api/products';
import { config } from '@/src/constants/config';
import { fallbackCategories, fallbackProducts } from '@/src/data/fallbackCatalog';
import type { AppCategory, AppProduct } from '@/src/types/models';

type CatalogState =
  | { status: 'loading'; products: AppProduct[]; categories: AppCategory[]; message: null }
  | { status: 'success'; products: AppProduct[]; categories: AppCategory[]; message: null }
  | { status: 'empty'; products: AppProduct[]; categories: AppCategory[]; message: null }
  | { status: 'fallback'; products: AppProduct[]; categories: AppCategory[]; message: string };

const initialState: CatalogState = { status: 'loading', products: [], categories: [], message: null };

export function useCatalogBootstrap() {
  const [state, setState] = useState<CatalogState>(initialState);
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
        const [products, categories] = await Promise.all([
          getProducts({ perPage: config.initialProductsPerPage }, controller.signal),
          getCategories(config.initialCategoriesPerPage, controller.signal),
        ]);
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
          status: 'fallback',
          products: fallbackProducts,
          categories: fallbackCategories,
          message: error instanceof Error ? error.message : 'The Store API is unavailable.',
        });
      }
    }

    void load();
    return () => controller.abort();
  }, [requestKey]);

  return { ...state, retry };
}
