import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';

const FAVORITES_STORAGE_KEY = '@galleryflora/favorite-product-ids/v1';

type FavoritesContextValue = {
  favoriteIds: number[];
  isHydrated: boolean;
  isFavorite: (productId: number) => boolean;
  addFavorite: (productId: number) => void;
  removeFavorite: (productId: number) => void;
  removeFavorites: (productIds: number[]) => void;
  toggleFavorite: (productId: number) => void;
};

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

function parseFavoriteIds(value: string | null): number[] {
  if (!value) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every((item) => Number.isInteger(item) && Number(item) > 0)) {
    throw new Error('Stored favorites are invalid.');
  }
  return [...new Set(parsed.map(Number))];
}

export function FavoritesProvider({ children }: PropsWithChildren) {
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const lastSerializedRef = useRef('');
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let isActive = true;
    async function restore() {
      try {
        const restored = parseFavoriteIds(await AsyncStorage.getItem(FAVORITES_STORAGE_KEY));
        if (!isActive) return;
        lastSerializedRef.current = JSON.stringify(restored);
        setFavoriteIds(restored);
      } catch {
        lastSerializedRef.current = '[]';
        await AsyncStorage.removeItem(FAVORITES_STORAGE_KEY).catch(() => undefined);
      } finally {
        if (isActive) setIsHydrated(true);
      }
    }
    void restore();
    return () => { isActive = false; };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    const serialized = JSON.stringify(favoriteIds);
    if (serialized === lastSerializedRef.current) return;
    lastSerializedRef.current = serialized;
    writeQueueRef.current = writeQueueRef.current
      .catch(() => undefined)
      .then(() => AsyncStorage.setItem(FAVORITES_STORAGE_KEY, serialized))
      .catch(() => undefined);
  }, [favoriteIds, isHydrated]);

  const addFavorite = useCallback((productId: number) => {
    setFavoriteIds((current) => current.includes(productId) ? current : [productId, ...current]);
  }, []);
  const removeFavorite = useCallback((productId: number) => {
    setFavoriteIds((current) => current.filter((id) => id !== productId));
  }, []);
  const removeFavorites = useCallback((productIds: number[]) => {
    const removed = new Set(productIds);
    setFavoriteIds((current) => current.filter((id) => !removed.has(id)));
  }, []);
  const toggleFavorite = useCallback((productId: number) => {
    setFavoriteIds((current) => current.includes(productId)
      ? current.filter((id) => id !== productId)
      : [productId, ...current]);
  }, []);
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const value = useMemo<FavoritesContextValue>(() => ({
    addFavorite,
    favoriteIds,
    isFavorite: (productId) => favoriteSet.has(productId),
    isHydrated,
    removeFavorite,
    removeFavorites,
    toggleFavorite,
  }), [addFavorite, favoriteIds, favoriteSet, isHydrated, removeFavorite, removeFavorites, toggleFavorite]);

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites(): FavoritesContextValue {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error('useFavorites must be used within FavoritesProvider.');
  return value;
}
