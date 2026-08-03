import { useCallback, useEffect, useState } from 'react';

import { getVendorProducts, updateVendorProductAvailability, VendorApiError, type VendorProductSummary } from '@/src/api/vendor';
import { useAuth } from '@/src/context/AuthContext';

type VendorListStatus = 'loading' | 'success' | 'empty' | 'error' | 'unauthorized';

export type VendorAvailabilityFilter = 'all' | 'active' | 'disabled' | 'out_of_stock';

export function useVendorProducts(perPage = 12, availability: VendorAvailabilityFilter = 'all') {
  const { token, user } = useAuth();
  const [items, setItems] = useState<VendorProductSummary[]>([]);
  const [status, setStatus] = useState<VendorListStatus>(token ? 'loading' : 'unauthorized');
  const [error, setError] = useState<VendorApiError | null>(null);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [itemErrors, setItemErrors] = useState<Record<number, VendorApiError>>({});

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
      const response = await getVendorProducts(token, 1, perPage, controller.signal, availability);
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
  }, [availability, perPage, refreshKey, token, user]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);
  const loadMore = useCallback(async () => {
    if (!token || isLoadingMore || status !== 'success' || page >= totalPages) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    try {
      const response = await getVendorProducts(token, nextPage, perPage, undefined, availability);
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
  }, [availability, isLoadingMore, page, perPage, status, token, totalPages]);

  const toggleAvailability = useCallback(async (id: number, enabled: boolean) => {
    const target = items.find((item) => item.id === id);
    if (!token || updatingId !== null || !target || typeof target.enabled !== 'boolean' || target.toggleAllowed !== true || typeof enabled !== 'boolean') return;
    setUpdatingId(id);
    setItemErrors((current) => { const next = { ...current }; delete next[id]; return next; });
    try {
      const updated = await updateVendorProductAvailability(token, id, enabled);
      if (updated && typeof updated.enabled === 'boolean' && typeof updated.toggleAllowed === 'boolean') {
        setItems((current) => {
          const next = current.map((item) => item.id === id ? updated : item);
          if (availability === 'active' && !updated.enabled) return next.filter((item) => item.id !== id);
          if (availability === 'disabled' && updated.enabled) return next.filter((item) => item.id !== id);
          return next;
        });
        setTotal((current) => (availability === 'active' && !updated.enabled) || (availability === 'disabled' && updated.enabled) ? Math.max(0, current - 1) : current);
      }
    } catch (cause: unknown) {
      setItemErrors((current) => ({ ...current, [id]: cause instanceof VendorApiError ? cause : new VendorApiError('unavailable') }));
    } finally { setUpdatingId(null); }
  }, [availability, items, token, updatingId]);

  return { error, hasMore: page > 0 && page < totalPages, isLoadingMore, itemErrors, items, loadMore, refresh, status, total, toggleAvailability, updatingId };
}
