import { Platform } from 'react-native';

import { ApiError } from '@/src/api/client';
import { getProducts } from '@/src/api/products';
import { config } from '@/src/constants/config';
import type { AppProduct } from '@/src/types/models';
import { plainText } from '@/src/utils/text';

type RawDokanAddress = {
  city?: unknown;
  country?: unknown;
  state?: unknown;
};

type RawDokanRating = {
  count?: unknown;
  rating?: unknown;
};

type RawDokanStore = {
  address?: unknown;
  banner?: unknown;
  featured?: unknown;
  gravatar?: unknown;
  images?: unknown;
  id: number;
  location?: unknown;
  rating?: unknown;
  registered?: unknown;
  shop_url?: unknown;
  store_name: string;
  trusted?: unknown;
};

type RawDokanProduct = {
  id: number;
  images?: unknown;
  name: string;
  post_author?: unknown;
  slug?: unknown;
  status?: unknown;
  store?: unknown;
};

type RawDokanProductStore = {
  address?: unknown;
  avatar?: unknown;
  id?: unknown;
  name?: unknown;
  url?: unknown;
};

type RawDokanProductImage = {
  alt?: unknown;
  name?: unknown;
  src?: unknown;
};

export type AppSupplier = {
  avatarUrl: string | null;
  bannerUrl: string | null;
  city: string | null;
  countryCode: string | null;
  countryName: string | null;
  featured: boolean;
  images: string[];
  id: number;
  location: string | null;
  name: string;
  rating: number | null;
  registeredAt: string | null;
  reviewCount: number;
  shopUrl: string | null;
  trusted: boolean;
};

export type AppSupplierProduct = {
  id: number;
  imageAlt: string;
  imageUrl: string | null;
  name: string;
  slug: string | null;
};

export type SupplierPage<T> = {
  items: T[];
  total: number;
  totalPages: number;
};

export type SupplierQuery = {
  bypassCache?: boolean;
  order?: 'asc' | 'desc';
  orderBy?: 'registered';
  page?: number;
  perPage?: number;
  search?: string;
  status?: 'all' | 'approved';
};

export type ProductSupplierSnapshot = {
  status: 'loading' | 'resolved' | 'unavailable';
  supplier: AppSupplier | null;
};

const supplierCache = new Map<number, AppSupplier>();
const supplierIdByProductId = new Map<number, number>();
const unavailableProductIds = new Set<number>();
const requestedProductIds = new Set<number>();
const supplierProductPageState = new Map<number, { nextPage: number; totalPages: number }>();
const supplierListeners = new Set<() => void>();
const SUPPLIER_PRODUCT_DIRECTORY_PAGE_SIZE = 24;
let supplierDirectoryPromise: Promise<AppSupplier[]> | null = null;
let supplierScanPromise: Promise<void> | null = null;

const countryNames: Record<string, string> = {
  BD: 'Bangladesh',
  EC: 'Ecuador',
  PY: 'Paraguay',
  US: 'United States',
  UZ: 'Uzbekistan',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isRawDokanStore(value: unknown): value is RawDokanStore {
  if (!isRecord(value)) return false;
  return typeof value.id === 'number' && typeof value.store_name === 'string';
}

function isRawDokanProduct(value: unknown): value is RawDokanProduct {
  if (!isRecord(value)) return false;
  return typeof value.id === 'number' && typeof value.name === 'string';
}

function readText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = plainText(value).trim();
  return normalized || null;
}

function readNumber(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeImageUrl(value: unknown, allowDefaultBanner = true): string | null {
  const url = readText(value);
  if (!url) return null;
  if (!allowDefaultBanner && url.includes('/plugins/dokan-lite/assets/images/default-store-banner.png')) return null;
  return /^https?:\/\//i.test(url) ? url : null;
}

function normalizeImageList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const urls = value
    .map((item) => {
      if (isRecord(item)) return item.src ?? item.url ?? item.thumbnail;
      return item;
    })
    .map((item) => normalizeImageUrl(item))
    .filter((url): url is string => !!url);
  return [...new Set(urls)];
}

function emitSupplierDirectoryChange() {
  supplierListeners.forEach((listener) => listener());
}

function rememberSupplier(supplier: AppSupplier) {
  supplierCache.set(supplier.id, supplier);
  emitSupplierDirectoryChange();
  return supplier;
}

function mapEmbeddedProductStore(value: unknown): AppSupplier | null {
  if (!isRecord(value)) return null;
  const store = value as RawDokanProductStore;
  const id = readNumber(store.id);
  const name = readText(store.name);
  if (!id || !Number.isInteger(id) || !name) return null;
  const address = isRecord(store.address) ? store.address as RawDokanAddress : null;
  const countryCode = readText(address?.country)?.toUpperCase() ?? null;
  const countryName = countryCode ? countryNames[countryCode] ?? countryCode : null;

  return {
    avatarUrl: normalizeImageUrl(store.avatar),
    bannerUrl: null,
    city: null,
    countryCode,
    countryName,
    featured: false,
    images: [normalizeImageUrl(store.avatar)].filter((url): url is string => !!url),
    id,
    location: countryName,
    name,
    rating: null,
    registeredAt: null,
    reviewCount: 0,
    shopUrl: normalizeImageUrl(store.url),
    trusted: false,
  };
}

function rememberProductSupplier(product: RawDokanProduct) {
  const embeddedSupplier = mapEmbeddedProductStore(product.store);
  const authorId = readNumber(product.post_author);
  const authorSupplierId = authorId && Number.isInteger(authorId) ? authorId : null;
  const embeddedSupplierId = embeddedSupplier?.id ?? null;

  if (authorSupplierId && embeddedSupplierId && authorSupplierId !== embeddedSupplierId) return;
  const supplierId = embeddedSupplierId ?? authorSupplierId;
  if (!supplierId) return;

  if (embeddedSupplier && !supplierCache.has(embeddedSupplier.id)) supplierCache.set(embeddedSupplier.id, embeddedSupplier);
  supplierIdByProductId.set(product.id, supplierId);
  unavailableProductIds.delete(product.id);
  emitSupplierDirectoryChange();
}

export function mapDokanStore(store: RawDokanStore): AppSupplier {
  const address = isRecord(store.address) ? store.address as RawDokanAddress : null;
  const countryCode = readText(address?.country)?.toUpperCase() ?? null;
  const countryName = countryCode ? countryNames[countryCode] ?? countryCode : null;
  const city = readText(address?.city);
  const explicitLocation = readText(store.location);
  const location = explicitLocation || [city, countryName].filter(Boolean).join(', ') || countryName;
  const ratingData = isRecord(store.rating) ? store.rating as RawDokanRating : null;
  const reviewCount = Math.max(0, Math.trunc(readNumber(ratingData?.count) ?? 0));
  const ratingValue = readNumber(ratingData?.rating);
  const bannerUrl = normalizeImageUrl(store.banner, false);
  const avatarUrl = normalizeImageUrl(store.gravatar);
  const images = [
    ...normalizeImageList(store.images),
    bannerUrl,
    avatarUrl,
  ].filter((url): url is string => !!url);

  return {
    avatarUrl,
    bannerUrl,
    city,
    countryCode,
    countryName,
    featured: store.featured === true,
    images: [...new Set(images)],
    id: store.id,
    location,
    name: plainText(store.store_name).trim() || `Supplier ${store.id}`,
    rating: reviewCount > 0 && ratingValue !== null ? ratingValue : null,
    registeredAt: readText(store.registered),
    reviewCount,
    shopUrl: normalizeImageUrl(store.shop_url),
    trusted: store.trusted === true,
  };
}

export function mapDokanProduct(product: RawDokanProduct): AppSupplierProduct {
  const images = Array.isArray(product.images) ? product.images.filter(isRecord) as RawDokanProductImage[] : [];
  const firstImage = images[0];
  const name = plainText(product.name).trim() || `Product ${product.id}`;

  return {
    id: product.id,
    imageAlt: readText(firstImage?.alt) || readText(firstImage?.name) || name,
    imageUrl: normalizeImageUrl(firstImage?.src),
    name,
    slug: readText(product.slug),
  };
}

type RequestQuery = Record<string, string | number | boolean | null | undefined>;

async function requestDokan(path: 'stores' | 'store' | 'products', options: {
  bypassCache?: boolean;
  query?: RequestQuery;
  signal?: AbortSignal;
  storeId?: number;
} = {}): Promise<{ data: unknown; total: number; totalPages: number }> {
  const isWeb = Platform.OS === 'web';
  const galleryFloraOrigin = new URL(config.apiBaseUrl).origin;
  const nativeBase = `${galleryFloraOrigin}/wp-json/dokan/v1/stores`;
  const baseUrl = isWeb ? '/api/galleryflora/suppliers' : nativeBase;
  const params = new URLSearchParams();

  Object.entries(options.query ?? {}).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') params.set(key, String(value));
  });
  if (isWeb && options.storeId) params.set('store_id', String(options.storeId));
  if (isWeb && path === 'products') params.set('include_products', 'true');

  const nativePath = !isWeb && options.storeId
    ? `/${options.storeId}${path === 'products' ? '/products' : ''}`
    : '';
  const requestUrl = `${baseUrl}${nativePath}${params.size ? `?${params.toString()}` : ''}`;
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(options.signal?.reason);
  options.signal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeout = setTimeout(() => controller.abort('Request timed out'), config.apiTimeoutMs);

  try {
    const response = await fetch(requestUrl, {
      cache: options.bypassCache ? 'no-store' : 'default',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new ApiError(`GalleryFlora suppliers API returned HTTP ${response.status}.`, response.status);
    const data: unknown = await response.json();
    const fallbackCount = Array.isArray(data) ? data.length : data ? 1 : 0;
    const total = Number(response.headers.get('x-wp-total')) || fallbackCount;
    const totalPages = Number(response.headers.get('x-wp-totalpages')) || (fallbackCount ? 1 : 0);
    return { data, total, totalPages };
  } catch (error: unknown) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) {
      throw new ApiError(options.signal?.aborted ? 'Request cancelled.' : 'GalleryFlora suppliers API timed out.');
    }
    throw new ApiError(error instanceof Error ? error.message : 'GalleryFlora suppliers request failed.');
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}

export async function getSuppliers(query: SupplierQuery = {}, signal?: AbortSignal): Promise<SupplierPage<AppSupplier>> {
  const response = await requestDokan('stores', {
    bypassCache: query.bypassCache,
    query: {
      order: query.order ?? 'desc',
      orderby: query.orderBy ?? 'registered',
      page: query.page ?? 1,
      per_page: query.perPage ?? 6,
      search: query.search,
      status: query.status ?? 'approved',
    },
    signal,
  });
  if (!Array.isArray(response.data) || !response.data.every(isRawDokanStore)) {
    throw new Error('GalleryFlora suppliers response has an unexpected shape.');
  }
  const items = response.data.map(mapDokanStore).map(rememberSupplier);
  return { items, total: response.total, totalPages: response.totalPages };
}

export async function getSupplier(id: number, signal?: AbortSignal): Promise<AppSupplier> {
  const cachedSupplier = supplierCache.get(id);
  if (cachedSupplier) return cachedSupplier;
  const response = await requestDokan('store', { signal, storeId: id });
  if (!isRawDokanStore(response.data)) {
    throw new Error('GalleryFlora supplier response has an unexpected shape.');
  }
  return rememberSupplier(mapDokanStore(response.data));
}

export async function getSupplierProducts(id: number, page = 1, perPage = 12, signal?: AbortSignal): Promise<SupplierPage<AppSupplierProduct>> {
  const response = await requestDokan('products', {
    query: { page, per_page: perPage },
    signal,
    storeId: id,
  });
  if (!Array.isArray(response.data) || !response.data.every(isRawDokanProduct)) {
    throw new Error('GalleryFlora supplier products response has an unexpected shape.');
  }
  response.data.forEach(rememberProductSupplier);
  const publishedProducts = response.data.filter((product) => product.status === undefined || product.status === 'publish');
  return {
    items: publishedProducts.map(mapDokanProduct),
    total: response.total,
    totalPages: response.totalPages,
  };
}

async function ensureSupplierDirectory(): Promise<AppSupplier[]> {
  if (!supplierDirectoryPromise) {
    supplierDirectoryPromise = getSuppliers({ perPage: 100, status: 'approved' })
      .then((page) => {
        page.items.forEach((supplier) => {
          if (!supplierProductPageState.has(supplier.id)) {
            supplierProductPageState.set(supplier.id, { nextPage: 1, totalPages: 1 });
          }
        });
        return page.items;
      })
      .catch((error) => {
        supplierDirectoryPromise = null;
        throw error;
      });
  }
  return supplierDirectoryPromise;
}

async function scanRequestedProductSuppliers() {
  if (supplierScanPromise) return supplierScanPromise;

  supplierScanPromise = (async () => {
    const suppliers = await ensureSupplierDirectory();

    while ([...requestedProductIds].some((productId) => !supplierIdByProductId.has(productId))) {
      const pagesToLoad = suppliers
        .map((supplier) => ({ supplier, state: supplierProductPageState.get(supplier.id)! }))
        .filter(({ state }) => state.nextPage <= state.totalPages);

      if (!pagesToLoad.length) {
        requestedProductIds.forEach((productId) => {
          if (!supplierIdByProductId.has(productId)) unavailableProductIds.add(productId);
        });
        emitSupplierDirectoryChange();
        break;
      }

      await Promise.all(pagesToLoad.map(async ({ supplier, state }) => {
        const pageNumber = state.nextPage;
        const page = await getSupplierProducts(supplier.id, pageNumber, SUPPLIER_PRODUCT_DIRECTORY_PAGE_SIZE);
        supplierProductPageState.set(supplier.id, {
          nextPage: pageNumber + 1,
          totalPages: Math.max(page.totalPages, 1),
        });
      }));
    }
  })().finally(() => {
    supplierScanPromise = null;
  });

  return supplierScanPromise;
}

export function getProductSupplierSnapshot(productId: number): ProductSupplierSnapshot {
  const supplierId = supplierIdByProductId.get(productId);
  const supplier = supplierId ? supplierCache.get(supplierId) ?? null : null;
  if (supplier) return { status: 'resolved', supplier };
  if (unavailableProductIds.has(productId)) return { status: 'unavailable', supplier: null };
  return { status: 'loading', supplier: null };
}

export function subscribeProductSuppliers(listener: () => void) {
  supplierListeners.add(listener);
  return () => {
    supplierListeners.delete(listener);
  };
}

export function requestProductSupplier(productId: number) {
  if (supplierIdByProductId.has(productId) || unavailableProductIds.has(productId)) return;
  requestedProductIds.add(productId);
  void scanRequestedProductSuppliers().catch(() => {
    requestedProductIds.forEach((requestedId) => unavailableProductIds.add(requestedId));
    emitSupplierDirectoryChange();
  });
}

export async function getHydratedSupplierProducts(
  id: number,
  page = 1,
  perPage = 12,
  signal?: AbortSignal,
): Promise<SupplierPage<AppProduct>> {
  const supplierPage = await getSupplierProducts(id, page, perPage, signal);
  const productIds = [...new Set(supplierPage.items.map((product) => product.id))];

  if (!productIds.length) {
    return { items: [], total: supplierPage.total, totalPages: supplierPage.totalPages };
  }

  const hydratedProducts = await getProducts({
    include: productIds,
    orderBy: 'include',
    perPage: productIds.length,
  }, signal);
  const productsById = new Map(hydratedProducts.map((product) => [product.id, product]));

  return {
    items: productIds.map((productId) => productsById.get(productId)).filter((product): product is AppProduct => !!product),
    total: supplierPage.total,
    totalPages: supplierPage.totalPages,
  };
}
