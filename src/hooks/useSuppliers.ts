import { useCallback, useEffect, useRef, useState } from 'react';

import { getSuppliers, type AppSupplier } from '@/src/api/suppliers';

type SuppliersStatus = 'loading' | 'success' | 'empty' | 'error';

type UseSuppliersOptions = {
  enabled?: boolean;
  loadAll?: boolean;
  perPage?: number;
};

export function useSuppliers({ enabled = true, loadAll = false, perPage = 6 }: UseSuppliersOptions = {}) {
  const [suppliers, setSuppliers] = useState<AppSupplier[]>([]);
  const [status, setStatus] = useState<SuppliersStatus>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [requestKey, setRequestKey] = useState(0);
  const bypassCacheRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();

    async function load() {
      if (!bypassCacheRef.current) setStatus('loading');
      setMessage(null);
      try {
        const firstPage = await getSuppliers({
          bypassCache: bypassCacheRef.current,
          order: 'desc',
          orderBy: 'registered',
          page: 1,
          perPage,
          status: 'approved',
        }, controller.signal);

        const suppliersById = new Map(firstPage.items.map((supplier) => [supplier.id, supplier]));
        if (loadAll && firstPage.totalPages > 1) {
          for (let nextPage = 2; nextPage <= firstPage.totalPages; nextPage += 1) {
            const nextResponse = await getSuppliers({
              bypassCache: bypassCacheRef.current,
              order: 'desc',
              orderBy: 'registered',
              page: nextPage,
              perPage,
              status: 'approved',
            }, controller.signal);
            nextResponse.items.forEach((supplier) => suppliersById.set(supplier.id, supplier));
          }
        }

        const response = {
          items: [...suppliersById.values()],
          total: firstPage.total,
          totalPages: firstPage.totalPages,
        };
        if (controller.signal.aborted) return;
        setSuppliers(response.items);
        setPage(1);
        setTotal(response.total);
        setTotalPages(response.totalPages);
        setStatus(response.items.length ? 'success' : 'empty');
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        setSuppliers([]);
        setStatus('error');
        setMessage(error instanceof Error ? error.message : 'Suppliers could not be loaded.');
      } finally {
        bypassCacheRef.current = false;
        if (!controller.signal.aborted) setIsRefreshing(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [enabled, loadAll, perPage, requestKey]);

  const retry = useCallback(() => {
    setStatus('loading');
    setRequestKey((key) => key + 1);
  }, []);

  const refresh = useCallback(() => {
    bypassCacheRef.current = true;
    setIsRefreshing(true);
    setRequestKey((key) => key + 1);
  }, []);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || status !== 'success' || page >= totalPages) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    setMessage(null);
    try {
      const response = await getSuppliers({
        order: 'desc',
        orderBy: 'registered',
        page: nextPage,
        perPage,
        status: 'approved',
      });
      setSuppliers((current) => {
        const byId = new Map(current.map((supplier) => [supplier.id, supplier]));
        response.items.forEach((supplier) => byId.set(supplier.id, supplier));
        return [...byId.values()];
      });
      setPage(nextPage);
      setTotal(response.total);
      setTotalPages(response.totalPages);
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : 'More suppliers could not be loaded.');
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, page, perPage, status, totalPages]);

  return {
    hasMore: page < totalPages,
    isLoadingMore,
    isRefreshing,
    loadMore,
    message,
    refresh,
    retry,
    status,
    suppliers,
    total,
  };
}
