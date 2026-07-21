import { useCallback, useEffect, useState } from 'react';

import { clearApiCache } from '@/src/api/client';
import { getProductVariations } from '@/src/api/products';
import type { AppVariation } from '@/src/types/models';

type VariationState = {
  variations: AppVariation[];
  status: 'idle' | 'loading' | 'success' | 'error';
  message: string | null;
};

const initialState: VariationState = { message: null, status: 'loading', variations: [] };

export function useProductVariations(productId: number | null, enabled: boolean) {
  const [state, setState] = useState<VariationState>(initialState);
  const [requestKey, setRequestKey] = useState(0);
  const retry = useCallback(() => {
    clearApiCache();
    setState(initialState);
    setRequestKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!productId || !enabled) return;
    const requestedProductId = productId;
    const controller = new AbortController();
    async function load() {
      try {
        const variations = await getProductVariations(requestedProductId, controller.signal);
        if (!controller.signal.aborted) setState({ message: null, status: 'success', variations });
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        setState({
          message: error instanceof Error ? error.message : 'Product options could not be loaded.',
          status: 'error',
          variations: [],
        });
      }
    }
    void load();
    return () => controller.abort();
  }, [enabled, productId, requestKey]);

  if (!enabled) return { message: null, retry, status: 'idle' as const, variations: [] as AppVariation[] };
  return { ...state, retry };
}
