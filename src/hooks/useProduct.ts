import { useCallback, useEffect, useState } from 'react';

import { clearApiCache } from '@/src/api/client';
import { getProduct } from '@/src/api/products';
import type { AppProduct } from '@/src/types/models';

type ProductState = {
  product: AppProduct | null;
  status: 'loading' | 'success' | 'error';
  message: string | null;
};

const initialState: ProductState = { message: null, product: null, status: 'loading' };

export function useProduct(productId: number | null) {
  const [state, setState] = useState<ProductState>(initialState);
  const [requestKey, setRequestKey] = useState(0);

  const retry = useCallback(() => {
    clearApiCache();
    setState(initialState);
    setRequestKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!productId) return;
    const validatedProductId = productId;
    const controller = new AbortController();

    async function load() {
      try {
        const product = await getProduct(validatedProductId, controller.signal);
        if (!controller.signal.aborted) setState({ message: null, product, status: 'success' });
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        setState({
          message: error instanceof Error ? error.message : 'The product could not be loaded.',
          product: null,
          status: 'error',
        });
      }
    }

    void load();
    return () => controller.abort();
  }, [productId, requestKey]);

  if (!productId) return { message: 'The product id is invalid.', product: null, retry, status: 'error' as const };
  return { ...state, retry };
}
