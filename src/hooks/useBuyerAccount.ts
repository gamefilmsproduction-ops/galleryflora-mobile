import { useCallback, useEffect, useState } from 'react';

import { BuyerApiError, getBuyerAddresses, getBuyerOrders, getBuyerProfile, type BuyerAddress, type BuyerOrderSummary, type BuyerProfile, updateBuyerAddresses, updateBuyerPassword, updateBuyerProfile } from '@/src/api/account';
import { useAuth } from '@/src/context/AuthContext';

export function useBuyerOrders(perPage = 12) {
  const { token, user } = useAuth();
  const [items, setItems] = useState<BuyerOrderSummary[]>([]);
  const [status, setStatus] = useState<'loading' | 'success' | 'empty' | 'error' | 'unauthorized'>(token && user ? 'loading' : 'unauthorized');
  const [error, setError] = useState<BuyerApiError | null>(null);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => { setItems([]); setPage(0); setError(null); });
    if (!token || !user) { queueMicrotask(() => setStatus('unauthorized')); return () => controller.abort(); }
    queueMicrotask(() => setStatus('loading'));
    void getBuyerOrders(token, 1, perPage).then((result) => { if (controller.signal.aborted) return; setItems(result.items); setPage(1); setTotalPages(result.totalPages); setStatus(result.items.length ? 'success' : 'empty'); }).catch((cause: unknown) => { if (controller.signal.aborted) return; setError(cause instanceof BuyerApiError ? cause : new BuyerApiError()); setStatus('error'); });
    return () => controller.abort();
  }, [perPage, refreshKey, token, user]);
  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);
  const loadMore = useCallback(async () => { if (!token || status !== 'success' || page >= totalPages) return; try { const result = await getBuyerOrders(token, page + 1, perPage); setItems((current) => [...current, ...result.items.filter((item) => !current.some((existing) => existing.id === item.id))]); setPage((value) => value + 1); setTotalPages(result.totalPages); } catch (cause: unknown) { setError(cause instanceof BuyerApiError ? cause : new BuyerApiError()); } }, [page, perPage, status, token, totalPages]);
  return { error, hasMore: page > 0 && page < totalPages, items, loadMore, refresh, status };
}

export function useBuyerAddresses() {
  const { token } = useAuth();
  const [addresses, setAddresses] = useState<{ billing: BuyerAddress; shipping: BuyerAddress } | null>(null);
  const [error, setError] = useState<BuyerApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { if (!token) { setLoading(false); setError(new BuyerApiError(401)); return; } setLoading(true); try { setAddresses(await getBuyerAddresses(token)); setError(null); } catch (cause: unknown) { setError(cause instanceof BuyerApiError ? cause : new BuyerApiError()); } finally { setLoading(false); } }, [token]);
  useEffect(() => { queueMicrotask(() => { void load(); }); }, [load]);
  const save = useCallback(async (payload: { billing?: BuyerAddress; shipping?: BuyerAddress }) => { if (!token) throw new BuyerApiError(401); const next = await updateBuyerAddresses(token, payload); setAddresses(next); return next; }, [token]);
  return { addresses, error, loading, reload: load, save };
}

export function useBuyerProfile() {
  const { token } = useAuth();
  const [profile, setProfile] = useState<BuyerProfile | null>(null);
  const [error, setError] = useState<BuyerApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { if (!token) { setLoading(false); setError(new BuyerApiError(401)); return; } setLoading(true); try { setProfile(await getBuyerProfile(token)); setError(null); } catch (cause: unknown) { setError(cause instanceof BuyerApiError ? cause : new BuyerApiError()); } finally { setLoading(false); } }, [token]);
  useEffect(() => { queueMicrotask(() => { void load(); }); }, [load]);
  const save = useCallback(async (payload: Partial<Pick<BuyerProfile, 'firstName' | 'lastName' | 'displayName'>>) => { if (!token) throw new BuyerApiError(401); const next = await updateBuyerProfile(token, payload); setProfile(next); return next; }, [token]);
  const savePassword = useCallback(async (payload: { currentPassword: string; newPassword: string; confirmPassword: string }) => { if (!token) throw new BuyerApiError(401); await updateBuyerPassword(token, payload); }, [token]);
  return { error, loading, profile, reload: load, save, savePassword };
}
