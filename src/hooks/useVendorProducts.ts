import { useCallback, useEffect, useState } from 'react';

import { getVendorProducts, VendorApiError, type VendorProductSummary } from '@/src/api/vendor';
import { useAuth } from '@/src/context/AuthContext';

type VendorListStatus = 'loading' | 'success' | 'empty' | 'error' | 'unauthorized';

export function useVendorProducts(perPage = 12) {
  const { token, user } = useAuth();
  const [items, setItems] = useState<VendorProductSummary[]>([]);
  const [status, setStatus] = useState<VendorListStatus>(token ? 'loading' : 'unauthorized');
  const [error, setError] = useState<VendorApiError | null>(null);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      setItems([]);
      setPage(0);
      setTotal(0);
      setTotalPages(0);
      setError(null);
      if (!token || !user) {
        setStatus('unauthorized');
        return;
      }
      setStatus('loading');
      const response = await getVendorProducts(token, 1, perPage, controller.signal);
      if (controller.signal.aborted) return;
      const uniqueItems = response.items.filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index);
      setItems(uniqueItems);
      setPage(1);
      setTotal(response.total);
      setTotalPages(response.totalPages);
      setStatus(uniqueItems.length ? 'success' : 'empty');
    })().catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      const nextError = cause instanceof VendorApiError ? cause : new VendorApiError('unavailable');
      setError(nextError);
      setStatus(nextError.code === 'unauthorized' || nextError.code === 'forbidden' ? 'unauthorized' : 'error');
    });
    return () => controller.abort();
  }, [perPage, refreshKey, token, user]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);
  const loadMore = useCallback(async () => {
    if (!token || isLoadingMore || status !== 'success' || page >= totalPages) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    try {
      const response = await getVendorProducts(token, nextPage, perPage);
      setItems((current) => {
        const byId = new Map(current.map((item) => [item.id, item]));
        response.items.forEach((item) => byId.set(item.id, item));
        return [...byId.values()];
      });
      setPage(nextPage);
      setTotal(response.total);
      setTotalPages(response.totalPages);
    } catch (cause: unknown) {
      if (cause instanceof VendorApiError) setError(cause);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, page, perPage, status, token, totalPages]);

  return { error, hasMore: page > 0 && page < totalPages, isLoadingMore, items, loadMore, refresh, status, total };
}
