import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import {
  getSupplier,
  getHydratedSupplierProducts,
  type AppSupplier,
} from '@/src/api/suppliers';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { ProductCard } from '@/src/components/ProductCard';
import { ProductFiltersSheet, countProductFilters, createEmptyProductFilters, matchesProductFilters, type ProductFilters } from '@/src/components/ProductFiltersSheet';
import { ProductGridSkeleton } from '@/src/components/ProductGridSkeleton';
import { SearchBar } from '@/src/components/SearchBar';
import { Screen } from '@/src/components/Screen';
import { colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import type { AppProduct } from '@/src/types/models';
import type { CatalogSort } from '@/src/hooks/useCatalogProducts';
import { useI18n } from '@/src/i18n';

const PAGE_SIZE = 12;

function parseSupplierId(value: string | string[] | undefined): number | null {
  const rawValue = Array.isArray(value) ? value[0] : value;
  const parsed = Number(rawValue);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function fallbackSupplier(id: number): AppSupplier {
  return {
    avatarUrl: null,
    bannerUrl: null,
    city: null,
    countryCode: null,
    countryName: null,
    featured: false,
    images: [],
    id,
    location: null,
    name: `Supplier ${id}`,
    rating: null,
    registeredAt: null,
    reviewCount: 0,
    shopUrl: null,
    trusted: false,
  };
}

export default function SupplierDetailsScreen() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const supplierId = parseSupplierId(id);
  const { width } = useWindowDimensions();
  const columns = width < 1100 ? 2 : 3;
  const contentWidth = Math.min(width, layout.maxContentWidth) - layout.screenGutter * 2;
  const productWidth = (contentWidth - spacing.md * (columns - 1)) / columns;
  const [supplier, setSupplier] = useState<AppSupplier | null>(null);
  const [products, setProducts] = useState<AppProduct[]>([]);
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [requestKey, setRequestKey] = useState(0);
  const [filterVisible, setFilterVisible] = useState(false);
  const [filters, setFilters] = useState<ProductFilters>(() => createEmptyProductFilters());
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<CatalogSort>('newest');

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      if (!supplierId) {
        setStatus('error');
        setMessage('Invalid supplier id.');
        return;
      }
      setStatus('loading');
      setMessage(null);
      try {
        const [supplierResult, productsResult] = await Promise.allSettled([
          getSupplier(supplierId, controller.signal),
          getHydratedSupplierProducts(supplierId, 1, PAGE_SIZE, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        if (productsResult.status === 'rejected') throw productsResult.reason;
        const productPage = productsResult.value;
        setSupplier(supplierResult.status === 'fulfilled' ? supplierResult.value : fallbackSupplier(supplierId));
        setProducts(Array.isArray(productPage.items) ? productPage.items : []);
        setPage(1);
        setTotalProducts(Number.isFinite(productPage.total) ? productPage.total : productPage.items.length);
        setTotalPages(Number.isFinite(productPage.totalPages) ? productPage.totalPages : 0);
        setStatus('success');
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        setStatus('error');
        setMessage(error instanceof Error ? error.message : 'Supplier could not be loaded.');
      }
    }

    void load();
    return () => controller.abort();
  }, [requestKey, supplierId]);

  const retry = useCallback(() => setRequestKey((key) => key + 1), []);

  const filteredProducts = useMemo(() => {
    const sourceProducts = Array.isArray(products) ? products : [];
    try {
      const query = search.trim().toLocaleLowerCase();
      const supplierCriteriaActive = filters.supplierIds.length || filters.supplierCountries.length || filters.verifiedOnly || filters.featuredOnly;
      return sourceProducts
        .filter((product) => {
          try {
            const name = typeof product.name === 'string' ? product.name : '';
            if (query && !name.toLocaleLowerCase().includes(query)) return false;
            if (!matchesProductFilters(product, filters)) return false;
            if (supplierCriteriaActive && !filters.supplierIds.includes(supplierId ?? 0)) return false;
            return true;
          } catch {
            return true;
          }
        })
        .sort((left, right) => {
          const leftPrice = Number(left.price?.amount) || 0;
          const rightPrice = Number(right.price?.amount) || 0;
          const leftRating = Number(left.rating) || 0;
          const rightRating = Number(right.rating) || 0;
          if (sort === 'price-asc') return leftPrice - rightPrice;
          if (sort === 'price-desc') return rightPrice - leftPrice;
          if (sort === 'rating' || sort === 'popular') return rightRating - leftRating || (right.reviewCount || 0) - (left.reviewCount || 0);
          return 0;
        });
    } catch {
      return sourceProducts;
    }
  }, [filters, products, search, sort, supplierId]);

  const supplierCategories = useMemo(() => {
    const categories = new Map<string, number>();
    products.forEach((product) => {
      const names = Array.isArray(product.categoryNames) ? product.categoryNames : [];
      const ids = Array.isArray(product.categoryIds) ? product.categoryIds : [];
      names.forEach((name, index) => {
        const normalizedName = name.trim();
        if (normalizedName && !categories.has(normalizedName)) categories.set(normalizedName, ids[index] ?? 0);
      });
    });
    return [...categories.entries()].map(([name, categoryId]) => ({
      description: '',
      id: categoryId,
      image: null,
      name,
      parentId: null,
      productCount: 0,
      slug: name.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    }));
  }, [products]);

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string }[] = [];
    filters.colors.forEach((value) => chips.push({ key: `colors:${value}`, label: value }));
    filters.categoryNames.forEach((value) => chips.push({ key: `categoryNames:${value}`, label: value }));
    filters.supplierCountries.forEach((value) => chips.push({ key: `supplierCountries:${value}`, label: value }));
    filters.stemLengths.forEach((value) => chips.push({ key: `stemLengths:${value}`, label: `${value} cm` }));
    filters.packSizes.forEach((value) => chips.push({ key: `packSizes:${value}`, label: `${value} stems` }));
    filters.supplierIds.forEach((value) => chips.push({ key: `supplierIds:${value}`, label: supplier?.name ?? `Supplier ${value}` }));
    if (filters.inStockOnly) chips.push({ key: 'inStockOnly', label: 'In stock' });
    if (filters.verifiedOnly) chips.push({ key: 'verifiedOnly', label: 'Verified' });
    if (filters.featuredOnly) chips.push({ key: 'featuredOnly', label: 'Featured' });
    if (filters.minPrice !== null) chips.push({ key: 'minPrice', label: `From €${filters.minPrice}` });
    if (filters.maxPrice !== null) chips.push({ key: 'maxPrice', label: `Up to €${filters.maxPrice}` });
    if (filters.minOrderQuantity !== null) chips.push({ key: 'minOrderQuantity', label: `MOQ ${filters.minOrderQuantity}` });
    return chips;
  }, [filters, supplier]);

  const clearFilterChip = useCallback((key: string) => {
    const separator = key.indexOf(':');
    const group = separator === -1 ? key : key.slice(0, separator);
    const value = separator === -1 ? null : key.slice(separator + 1);
    setFilters((current) => {
      if (group === 'colors' || group === 'categoryNames' || group === 'supplierCountries' || group === 'stemLengths' || group === 'packSizes') {
        return { ...current, [group]: current[group].filter((item) => item !== value) };
      }
      if (group === 'supplierIds') return { ...current, supplierIds: current.supplierIds.filter((id) => String(id) !== value) };
      if (group === 'inStockOnly' || group === 'verifiedOnly' || group === 'featuredOnly') return { ...current, [group]: false };
      if (group === 'minPrice' || group === 'maxPrice' || group === 'minOrderQuantity') return { ...current, [group]: null };
      return current;
    });
  }, []);

  const loadMore = useCallback(async () => {
    if (!supplierId || isLoadingMore || page >= totalPages) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    setMessage(null);
    try {
      const response = await getHydratedSupplierProducts(supplierId, nextPage, PAGE_SIZE);
      setProducts((current) => {
        const byId = new Map(current.map((product) => [product.id, product]));
        response.items.forEach((product) => byId.set(product.id, product));
        return [...byId.values()];
      });
      setPage(nextPage);
      setTotalProducts(response.total);
      setTotalPages(response.totalPages);
    } catch (error: unknown) {
      setMessage(error instanceof Error ? error.message : 'More supplier products could not be loaded.');
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, page, supplierId, totalPages]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/suppliers');
  };

  const routeHeader = (
    <View style={styles.routeHeader}>
      <Pressable accessibilityLabel={t('product.back')} accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
        <Ionicons color={colors.text} name="arrow-back" size={22} />
      </Pressable>
      <Text numberOfLines={1} style={styles.routeTitle}>{t('supplier.profile')}</Text>
      <View style={styles.headerSpacer} />
    </View>
  );

  if (status === 'loading') {
    return (
      <Screen scroll={false}>
        {routeHeader}
        <View accessibilityLabel={t('supplier.loading')} style={styles.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>{t('supplier.loading')}</Text>
        </View>
        <ProductGridSkeleton cardWidth={productWidth} columns={columns} />
      </Screen>
    );
  }

  if (status === 'error' || !supplier) {
    return (
      <Screen scroll={false}>
        {routeHeader}
        <ErrorState message={message ?? undefined} onRetry={retry} />
      </Screen>
    );
  }

  const locationLabel = supplier.location || supplier.countryName;
  const header = (
    <View>
      {routeHeader}
      <View style={styles.profileCard}>
        <View style={[styles.banner, width >= 768 && styles.bannerWide]}>
          {supplier.bannerUrl ? (
            <Image accessibilityLabel={`${supplier.name} banner`} cachePolicy="memory-disk" contentFit="cover" source={supplier.bannerUrl} style={styles.image} transition={200} />
          ) : (
            <View style={styles.bannerFallback}><Ionicons color={colors.primaryDark} name="flower-outline" size={44} /></View>
          )}
          <View style={styles.bannerShade} />
        </View>
        <View style={styles.profileBody}>
          <View style={styles.avatar}>
            {supplier.avatarUrl ? (
              <Image accessibilityLabel={`${supplier.name} logo`} cachePolicy="memory-disk" contentFit="cover" source={supplier.avatarUrl} style={styles.image} transition={180} />
            ) : (
              <Ionicons color={colors.primaryDark} name="storefront-outline" size={32} />
            )}
          </View>
          <View style={styles.identityRow}>
            <View style={styles.identityCopy}>
              <Text style={styles.name}>{supplier.name}</Text>
              {locationLabel ? (
                <View style={styles.locationRow}>
                  <Ionicons color={colors.mutedText} name="location-outline" size={16} />
                  <Text style={styles.locationText}>{locationLabel}</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.profileBadges}>
              {supplier.trusted ? <View style={styles.profileBadge}><Ionicons color={colors.primaryDark} name="shield-checkmark-outline" size={15} /><Text style={styles.profileBadgeText}>{t('supplier.trusted')}</Text></View> : null}
              {supplier.featured ? <View style={styles.profileBadge}><Ionicons color={colors.primaryDark} name="sparkles-outline" size={15} /><Text style={styles.profileBadgeText}>{t('supplier.featured')}</Text></View> : null}
            </View>
          </View>
          <View style={styles.ratingRow}>
            <Ionicons color={colors.star} name={supplier.rating !== null && supplier.rating >= 1 ? 'star' : 'star-outline'} size={16} />
            <Text style={styles.ratingValue}>{(supplier.rating ?? 0).toFixed(1)}</Text>
            <Text style={styles.ratingCount}>{supplier.reviewCount} reviews</Text>
          </View>
        </View>
      </View>

      <View style={styles.productsHeading}>
        <View>
          <Text style={styles.productsEyebrow}>{t('supplier.liveAssortment')}</Text>
          <Text style={styles.productsTitle}>{t('supplier.products')}</Text>
        </View>
        <View style={styles.productCountBadge}>
          <Text style={styles.productCountValue}>{products.length} / {totalProducts}</Text>
          <Text style={styles.productCountLabel}>{t('supplier.loaded')}</Text>
        </View>
      </View>
      <View style={styles.productsControls}>
        <SearchBar onChangeText={setSearch} placeholder={`${t('supplier.products')} · ${t('search.placeholder')}`} value={search} />
        <Pressable accessibilityLabel={t('filters.filters') + (countProductFilters(filters) ? ', active' : '')} accessibilityRole="button" onPress={() => setFilterVisible(true)} style={({ pressed }) => [styles.filterButton, countProductFilters(filters) > 0 && styles.filterButtonActive, pressed && styles.pressed]}>
          <Ionicons color={countProductFilters(filters) > 0 ? colors.surface : colors.text} name="options-outline" size={19} />
          <Text style={[styles.filterButtonText, countProductFilters(filters) > 0 && styles.filterButtonTextActive]}>{t('filters.filters')}</Text>
          {countProductFilters(filters) ? <Text style={styles.filterCount}>{countProductFilters(filters)}</Text> : null}
        </Pressable>
      </View>
      {activeFilterChips.length ? (
        <View accessibilityLabel={t('filters.filters')} style={styles.activeFilters}>
          {activeFilterChips.map((chip) => (
            <Pressable accessibilityLabel={`Remove ${chip.label} filter`} accessibilityRole="button" key={chip.key} onPress={() => clearFilterChip(chip.key)} style={({ pressed }) => [styles.activeFilterChip, pressed && styles.pressed]}>
              <Text numberOfLines={1} style={styles.activeFilterText}>{chip.label}</Text>
              <Ionicons color={colors.primaryDark} name="close" size={13} />
            </Pressable>
          ))}
        </View>
      ) : null}
      <ProductFiltersSheet key={filterVisible ? 'supplier-filters-open' : 'supplier-filters-closed'} categories={supplierCategories} filters={filters} onApply={setFilters} onChangeSort={setSort} onClose={() => setFilterVisible(false)} sort={sort} suppliers={supplier ? [supplier] : []} title={`${t('filters.filters')}: ${t('supplier.products')}`} visible={filterVisible} />
    </View>
  );

  const footer = (
    <View style={styles.footer}>
      {message ? <Text style={styles.footerError}>{message}</Text> : null}
      {page < totalPages ? (
        <Pressable accessibilityRole="button" disabled={isLoadingMore} onPress={() => void loadMore()} style={({ pressed }) => [styles.loadMore, pressed && styles.pressed]}>
          {isLoadingMore ? <ActivityIndicator color={colors.surface} size="small" /> : null}
          <Text style={styles.loadMoreText}>{isLoadingMore ? 'Loading…' : 'Load more products'}</Text>
        </Pressable>
      ) : filteredProducts.length ? <Text style={styles.endText}>All {filteredProducts.length} matching supplier products are loaded.</Text> : null}
    </View>
  );
  void footer;

  const localizedFooter = (
    <View style={styles.footer}>
      {message ? <Text style={styles.footerError}>{message}</Text> : null}
      {page < totalPages ? (
        <Pressable accessibilityRole="button" disabled={isLoadingMore} onPress={() => void loadMore()} style={({ pressed }) => [styles.loadMore, pressed && styles.pressed]}>
          {isLoadingMore ? <ActivityIndicator color={colors.surface} size="small" /> : null}
          <Text style={styles.loadMoreText}>{isLoadingMore ? t('catalog.loadingMore') : t('catalog.loadMore')}</Text>
        </Pressable>
      ) : filteredProducts.length ? <Text style={styles.endText}>{t('supplier.allMatchingLoaded')}</Text> : null}
    </View>
  );

  return (
    <Screen scroll={false}>
      <FlatList
        ListEmptyComponent={(
          <EmptyState
            description={search || countProductFilters(filters) ? t('supplier.tryFilters') : t('supplier.noProductsDescription')}
            icon="flower-outline"
            title={t('supplier.noProducts')}
          />
        )}
        ListFooterComponent={localizedFooter}
        ListHeaderComponent={header}
        columnWrapperStyle={columns > 1 ? styles.productRow : undefined}
        contentContainerStyle={styles.listContent}
        data={filteredProducts}
        key={`supplier-products-${columns}`}
        keyExtractor={(product) => String(product.id)}
        numColumns={columns}
        renderItem={({ index, item }) => <ProductCard entranceIndex={index} product={item} width={productWidth} />}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: 112 },
  routeHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between', minHeight: 68, paddingVertical: spacing.sm },
  routeTitle: { ...typography.h2, color: colors.text, flex: 1, textAlign: 'center' },
  headerButton: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  headerSpacer: { height: layout.minTouchTarget, width: layout.minTouchTarget },
  loading: { alignItems: 'center', gap: spacing.md, justifyContent: 'center', paddingBottom: spacing.xl, paddingTop: spacing.xl },
  loadingText: { ...typography.body, color: colors.mutedText },
  profileCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.xl, borderWidth: 1, overflow: 'hidden', ...shadows.card },
  banner: { backgroundColor: colors.primarySoft, height: 180, position: 'relative' },
  bannerWide: { height: 240 },
  image: { height: '100%', width: '100%' },
  bannerFallback: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  bannerShade: { backgroundColor: 'rgba(10, 37, 25, 0.08)', bottom: 0, left: 0, pointerEvents: 'none', position: 'absolute', right: 0, top: 0 },
  profileBody: { padding: spacing.xl, paddingTop: 52 },
  avatar: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.surface, borderRadius: radius.lg, borderWidth: 4, height: 88, justifyContent: 'center', left: spacing.xl, overflow: 'hidden', position: 'absolute', top: -44, width: 88 },
  identityRow: { alignItems: 'flex-start', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, justifyContent: 'space-between' },
  identityCopy: { flex: 1, minWidth: 180 },
  name: { ...typography.h1, color: colors.text },
  locationRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm },
  locationText: { ...typography.body, color: colors.mutedText },
  profileBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  profileBadge: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.pill, flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  profileBadgeText: { ...typography.caption, color: colors.primaryDark },
  ratingRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, marginTop: spacing.md },
  ratingValue: { ...typography.label, color: colors.text },
  ratingCount: { ...typography.caption, color: colors.mutedText },
  productsHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.lg, marginTop: spacing.xxl },
  productsEyebrow: { ...typography.caption, color: colors.primaryDark, fontWeight: '800', letterSpacing: 1.1 },
  productsTitle: { ...typography.h2, color: colors.text, marginTop: spacing.xs },
  productCountBadge: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.lg, minWidth: 92, padding: spacing.sm },
  productCountValue: { ...typography.label, color: colors.primaryDark, fontSize: 16 },
  productCountLabel: { ...typography.caption, color: colors.mutedText },
  productsControls: { gap: spacing.sm, marginBottom: spacing.md },
  filterButton: { alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, minHeight: 46, paddingHorizontal: spacing.md },
  filterButtonActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  filterButtonText: { ...typography.label, color: colors.text },
  filterButtonTextActive: { color: colors.surface },
  filterCount: { ...typography.caption, color: colors.surface, fontWeight: '800' },
  activeFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  activeFilterChip: { alignItems: 'center', backgroundColor: colors.primarySoft, borderColor: colors.primary, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, maxWidth: '100%', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  activeFilterText: { ...typography.caption, color: colors.primaryDark, flexShrink: 1 },
  productRow: { gap: spacing.md, marginBottom: spacing.md },
  footer: { alignItems: 'center', paddingBottom: spacing.xl, paddingTop: spacing.lg },
  loadMore: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, flexDirection: 'row', gap: spacing.sm, justifyContent: 'center', minHeight: 48, paddingHorizontal: spacing.xl },
  loadMoreText: { ...typography.label, color: colors.surface },
  footerError: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  endText: { ...typography.caption, color: colors.mutedText },
  pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] },
});
