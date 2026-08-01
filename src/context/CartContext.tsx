import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import type { AppMoney, AppProduct, AppVariation, CartItem } from '@/src/types/models';

const CART_STORAGE_KEY = '@galleryflora/cart-lines/v1';

type AddCartItemOptions = {
  quantity?: number;
  variation?: AppVariation | null;
  selectedAttributes?: Record<string, string>;
};

export type CartAddFeedback = {
  id: string;
  imageUrl: string | null;
};

type CartContextValue = {
  addFeedback: CartAddFeedback | null;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  isHydrated: boolean;
  addProduct: (product: AppProduct, options?: AddCartItemOptions) => void;
  clearAddFeedback: () => void;
  clearCart: () => void;
  decreaseQuantity: (key: string) => void;
  increaseQuantity: (key: string) => void;
  removeItem: (key: string) => void;
  setQuantity: (key: string, quantity: number) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isMoney(value: unknown): value is AppMoney {
  if (!isRecord(value)) return false;
  return typeof value.amount === 'number'
    && typeof value.regularAmount === 'number'
    && (value.saleAmount === null || typeof value.saleAmount === 'number')
    && typeof value.currencyCode === 'string'
    && typeof value.currencySymbol === 'string'
    && typeof value.minorUnit === 'number'
    && (value.range === null || (isRecord(value.range) && typeof value.range.min === 'number' && typeof value.range.max === 'number'));
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === 'string');
}

function isCartItem(value: unknown): value is CartItem {
  if (!isRecord(value)) return false;
  const imageValid = value.image === null || (isRecord(value.image)
    && typeof value.image.id === 'number'
    && typeof value.image.url === 'string'
    && typeof value.image.thumbnailUrl === 'string'
    && typeof value.image.alt === 'string');
  return typeof value.key === 'string'
    && typeof value.productId === 'number'
    && typeof value.productName === 'string'
    && imageValid
    && isMoney(value.unitPrice)
    && Number.isInteger(value.quantity) && Number(value.quantity) >= 1
    && (value.variationId === null || typeof value.variationId === 'number')
    && isStringRecord(value.selectedAttributes)
    && (value.selectedStemLength === null || typeof value.selectedStemLength === 'string')
    && typeof value.isInStock === 'boolean'
    && typeof value.isPurchasable === 'boolean';
}

function parseCart(value: string | null): CartItem[] {
  if (!value) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every(isCartItem)) throw new Error('Stored cart is invalid.');
  const unique = new Map<string, CartItem>();
  parsed.forEach((item) => {
    const existing = unique.get(item.key);
    unique.set(item.key, existing ? { ...existing, quantity: existing.quantity + item.quantity } : item);
  });
  return [...unique.values()];
}

function createLineKey(productId: number, variationId: number | null, attributes: Record<string, string>): string {
  const attributeKey = Object.entries(attributes)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}:${value}`)
    .join('|');
  return `${productId}:${variationId ?? 'simple'}:${attributeKey}`;
}

export function CartProvider({ children }: PropsWithChildren) {
  const [addFeedback, setAddFeedback] = useState<CartAddFeedback | null>(null);
  const [items, setItems] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const lastSerializedRef = useRef('');
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const feedbackSequenceRef = useRef(0);

  useEffect(() => {
    let isActive = true;
    async function restore() {
      try {
        const restored = parseCart(await AsyncStorage.getItem(CART_STORAGE_KEY));
        if (!isActive) return;
        lastSerializedRef.current = JSON.stringify(restored);
        setItems(restored);
      } catch {
        lastSerializedRef.current = '[]';
        await AsyncStorage.removeItem(CART_STORAGE_KEY).catch(() => undefined);
      } finally {
        if (isActive) setIsHydrated(true);
      }
    }
    void restore();
    return () => { isActive = false; };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    const serialized = JSON.stringify(items);
    if (serialized === lastSerializedRef.current) return;
    lastSerializedRef.current = serialized;
    writeQueueRef.current = writeQueueRef.current
      .catch(() => undefined)
      .then(() => AsyncStorage.setItem(CART_STORAGE_KEY, serialized))
      .catch(() => undefined);
  }, [isHydrated, items]);

  const addProduct = useCallback((product: AppProduct, options: AddCartItemOptions = {}) => {
    const selectedAttributes = options.selectedAttributes ?? options.variation?.selectedAttributes ?? {};
    const variationId = options.variation?.id ?? null;
    const key = createLineKey(product.id, variationId, selectedAttributes);
    const quantity = Math.max(1, Math.floor(options.quantity ?? 1));
    const line: CartItem = {
      key,
      productId: product.id,
      productName: product.name,
      image: options.variation?.image ?? product.images[0] ?? null,
      unitPrice: options.variation?.price ?? product.price,
      quantity,
      variationId,
      selectedAttributes,
      selectedStemLength: selectedAttributes['stem-length'] ?? product.stemLength,
      isInStock: options.variation?.isInStock ?? product.isInStock,
      isPurchasable: options.variation?.isPurchasable ?? product.isPurchasable,
    };
    setAddFeedback({
      id: `${Date.now()}-${feedbackSequenceRef.current++}`,
      imageUrl: line.image?.thumbnailUrl ?? line.image?.url ?? null,
    });
    setItems((current) => {
      const existing = current.find((item) => item.key === key);
      return existing
        ? current.map((item) => item.key === key ? { ...item, quantity: item.quantity + quantity } : item)
        : [line, ...current];
    });
  }, []);

  const clearAddFeedback = useCallback(() => setAddFeedback(null), []);
  const setQuantity = useCallback((key: string, quantity: number) => {
    const safeQuantity = Math.max(1, Math.floor(quantity));
    setItems((current) => current.map((item) => item.key === key ? { ...item, quantity: safeQuantity } : item));
  }, []);
  const increaseQuantity = useCallback((key: string) => {
    setItems((current) => current.map((item) => item.key === key ? { ...item, quantity: item.quantity + 1 } : item));
  }, []);
  const decreaseQuantity = useCallback((key: string) => {
    setItems((current) => current.map((item) => item.key === key ? { ...item, quantity: Math.max(1, item.quantity - 1) } : item));
  }, []);
  const removeItem = useCallback((key: string) => setItems((current) => current.filter((item) => item.key !== key)), []);
  const clearCart = useCallback(() => setItems([]), []);
  const itemCount = useMemo(() => items.reduce((total, item) => total + item.quantity, 0), [items]);
  const subtotal = useMemo(() => items.reduce((total, item) => total + item.unitPrice.amount * item.quantity, 0), [items]);
  const value = useMemo<CartContextValue>(() => ({
    addFeedback,
    addProduct,
    clearAddFeedback,
    clearCart,
    decreaseQuantity,
    increaseQuantity,
    isHydrated,
    itemCount,
    items,
    removeItem,
    setQuantity,
    subtotal,
  }), [addFeedback, addProduct, clearAddFeedback, clearCart, decreaseQuantity, increaseQuantity, isHydrated, itemCount, items, removeItem, setQuantity, subtotal]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used within CartProvider.');
  return value;
}
