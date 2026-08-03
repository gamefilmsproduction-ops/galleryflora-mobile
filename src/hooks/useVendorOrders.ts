import { useCallback, useEffect, useState } from 'react';

import { getVendorOrders, transitionVendorOrder, VendorApiError, type VendorOrderSummary, type VendorTransitionAction } from '@/src/api/vendor';
import { useAuth } from '@/src/context/AuthContext';

type VendorListStatus = 'loading' | 'success' | 'empty' | 'error' | 'unauthorized';

export function useVendorOrders(perPage = 12) {
  const { token, user } = useAuth();
  const [items, setItems] = useState<VendorOrderSummary[]>([]);
  const [status, setStatus] = useState<VendorListStatus>(token ? 'loading' : 'unauthorized');
  const [error, setError] = useState<VendorApiError | null>(null);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<number, VendorApiError>>({});
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      setItems([]);
      setPage(0);
      setTotal(0);
      setTotalPages(0);
      setError(null);
      setRowErrors({});
      if (!token || !user) {
        setStatus('unauthorized');
        return;
      }
      setStatus('loading');
      const response = await getVendorOrders(token, 1, perPage, controller.signal);
      if (controller.signal.aborted) return;
      setItems(response.items);
      setPage(1);
      setTotal(response.total);
      setTotalPages(response.totalPages);
      setStatus(response.items.length ? 'success' : 'empty');
    })().catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      const nextError = cause instanceof VendorApiError ? cause : new VendorApiError('unavailable');
      setError(nextError);
      setStatus(nextError.code === 'unauthorized' || nextError.code === 'forbidden' ? 'unauthorized' : 'error');
    });
    return () => controller.abort();
  }, [perPage, refreshKey, token, user]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);
  const transitionOrder = useCallback(async (orderId: number, action: VendorTransitionAction) => {
    if (!token || updatingId !== null || !Number.isInteger(orderId) || orderId < 1) return null;
    setUpdatingId(orderId);
    setRowErrors((current) => {
      const next = { ...current };
      delete next[orderId];
      return next;
    });
    try {
      const updated = await transitionVendorOrder(token, orderId, action);
      setItems((current) => current.map((item) => item.id === updated.id ? updated : item));
      return updated;
    } catch (cause: unknown) {
      const nextError = cause instanceof VendorApiError ? cause : new VendorApiError('unavailable');
      setRowErrors((current) => ({ ...current, [orderId]: nextError }));
      if (nextError.status === 409) refresh();
      return null;
    } finally {
      setUpdatingId(null);
    }
  }, [refresh, token, updatingId]);
  const loadMore = useCallback(async () => {
    if (!token || isLoadingMore || status !== 'success' || page >= totalPages) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    try {
      const response = await getVendorOrders(token, nextPage, perPage);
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

  return { error, hasMore: page > 0 && page < totalPages, isLoadingMore, items, loadMore, refresh, rowErrors, status, total, transitionOrder, updatingId };
}
