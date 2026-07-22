import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppHeader } from '@/src/components/AppHeader';
import { CatalogControls, type CatalogFilters } from '@/src/components/CatalogControls';
import { CategoryChips } from '@/src/components/CategoryChips';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { ProductCard } from '@/src/components/ProductCard';
import { ProductGridSkeleton } from '@/src/components/ProductGridSkeleton';
import { SearchBar } from '@/src/components/SearchBar';
import { getDemoCategoryFallback } from '@/src/constants/demoCategoryFallback';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useCatalogProducts, type CatalogSort } from '@/src/hooks/useCatalogProducts';
import { useDebouncedValue } from '@/src/hooks/useDebouncedValue';

function parseCategory(value: string | string[] | undefined): number | null {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return null;
  const parsed = Number(rawValue);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseTextParam(value: string | string[] | undefined): string | null {
  const rawValue = Array.isArray(value) ? value[0] : value;
  const normalizedValue = rawValue?.trim();
  return normalizedValue || null;
}

export function CatalogMarketplace() {
  const params = useLocalSearchParams<{
    category?: string | string[];
    categoryName?: string | string[];
    categorySlug?: string | string[];
  }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const requestedCategory = parseCategory(params.category);
  const categoryFallback = getDemoCategoryFallback(requestedCategory);
  const fallbackCategoryName = parseTextParam(params.categoryName) ?? categoryFallback?.name ?? null;
  const selectedCategory = categoryFallback ? null : requestedCategory;
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<CatalogSort>('newest');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [filterVisible, setFilterVisible] = useState(false);
  const [sortVisible, setSortVisible] = useState(false);
  const debouncedSearch = useDebouncedValue(search);
  const columns = width < 768 ? 2 : width < 1050 ? 3 : width < 1350 ? 4 : 5;
  const contentWidth = Math.min(width, layout.maxContentWidth) - layout.screenGutter * 2;
  const cardWidth = (contentWidth - spacing.md * (columns - 1)) / columns;

  const {
    categories,
    hasMore,
    isLoadingMore,
    isRefreshing,
    loadMore,
    message,
    products,
    refresh,
    retry,
    status,
  } = useCatalogProducts({ categoryId: selectedCategory, search: debouncedSearch, sort });

  const filters = useMemo<CatalogFilters>(() => ({
    categoryId: selectedCategory,
    inStockOnly,
    maxPrice,
    minPrice,
  }), [inStockOnly, maxPrice, minPrice, selectedCategory]);
  const activeFilterCount = [inStockOnly, minPrice !== null, maxPrice !== null, selectedCategory !== null].filter(Boolean).length;
  const selectableCategories = categories.filter((category) => category.productCount > 0 || category.id === selectedCategory);

  const visibleProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return products.filter((product) => {
      if (normalizedSearch && !product.name.toLocaleLowerCase().includes(normalizedSearch)) return false;
      if (inStockOnly && !product.isInStock) return false;
      const lowestPrice = product.price.range?.min ?? product.price.amount;
      const highestPrice = product.price.range?.max ?? product.price.amount;
      if (minPrice !== null && highestPrice < minPrice) return false;
      if (maxPrice !== null && lowestPrice > maxPrice) return false;
      return true;
    });
  }, [inStockOnly, maxPrice, minPrice, products, search]);

  const selectCategory = (categoryId: number | null) => {
    if (!categoryId) {
      router.replace('/catalog');
      return;
    }
    const category = categories.find((item) => item.id === categoryId);
    router.setParams({
      category: String(categoryId),
      categoryName: category?.name ?? '',
      categorySlug: category?.slug ?? '',
    });
  };

  const applyFilters = (nextFilters: CatalogFilters) => {
    setInStockOnly(nextFilters.inStockOnly);
    setMinPrice(nextFilters.minPrice);
    setMaxPrice(nextFilters.maxPrice);
    if (nextFilters.categoryId !== selectedCategory) selectCategory(nextFilters.categoryId);
  };

  const header = (
    <View style={styles.headerContent}>
      <AppHeader />
      <View style={styles.titleRow}>
        <View style={styles.titleCopy}>
          <Text style={styles.eyebrow}>WHOLESALE CATALOG</Text>
          <Text style={styles.title}>Find flowers for your business</Text>
          <Text style={styles.subtitle}>Compare fresh offers from international suppliers.</Text>
        </View>
        {status === 'success' ? (
          <View style={styles.resultBadge}>
            <Text style={styles.resultValue}>{visibleProducts.length}{hasMore ? '+' : ''}</Text>
            <Text style={styles.resultLabel}>products</Text>
          </View>
        ) : null}
      </View>
      {categoryFallback && fallbackCategoryName ? (
        <View accessibilityRole="summary" style={styles.demoBanner}>
          <View style={styles.demoBannerCopy}>
            <Ionicons color={colors.primaryDark} name="information-circle-outline" size={20} />
            <Text style={styles.demoBannerText}>
              {fallbackCategoryName} assortment is being prepared. Showing all available products.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/catalog')}
            style={({ pressed }) => [styles.demoBannerAction, pressed && styles.pressed]}>
            <Text style={styles.demoBannerActionText}>View all products</Text>
          </Pressable>
        </View>
      ) : null}
      <SearchBar
        onChangeText={setSearch}
        placeholder="Search flowers or varieties"
        value={search}
      />
      <View style={styles.chipsWrap}>
        <CategoryChips
          categories={selectableCategories}
          onSelect={selectCategory}
          selectedId={selectedCategory}
        />
      </View>
      <CatalogControls
        categories={selectableCategories}
        filterVisible={filterVisible}
        filters={filters}
        onApplyFilters={applyFilters}
        onChangeSort={setSort}
        onCloseFilter={() => setFilterVisible(false)}
        onCloseSort={() => setSortVisible(false)}
        onOpenFilter={() => setFilterVisible(true)}
        onOpenSort={() => setSortVisible(true)}
        sort={sort}
        sortVisible={sortVisible}
      />
      <View style={styles.productsHeading}>
        <Text style={styles.productsTitle}>Available products</Text>
        {activeFilterCount ? (
          <View style={styles.filterLabel}>
            <Ionicons color={colors.primaryDark} name="checkmark-circle" size={16} />
            <Text style={styles.filterLabelText}>{activeFilterCount} active</Text>
          </View>
        ) : null}
      </View>
    </View>
  );

  const footer = status === 'success' ? (
    <View style={styles.footer}>
      {message ? <Text style={styles.loadMoreError}>{message}</Text> : null}
      {hasMore ? (
        <Pressable
          accessibilityRole="button"
          disabled={isLoadingMore}
          onPress={() => void loadMore()}
          style={({ pressed }) => [styles.loadMoreButton, pressed && styles.pressed]}>
          {isLoadingMore ? <ActivityIndicator color={colors.surface} size="small" /> : null}
          <Text style={styles.loadMoreText}>{isLoadingMore ? 'Loading…' : 'Load more products'}</Text>
        </Pressable>
      ) : visibleProducts.length ? <Text style={styles.endText}>You have reached the end of the catalog.</Text> : null}
    </View>
  ) : null;

  return (
    <FlatList
      ListEmptyComponent={
        status === 'loading' ? (
          <ProductGridSkeleton cardWidth={cardWidth} columns={columns} />
        ) : status === 'error' ? (
          <ErrorState message={message ?? undefined} onRetry={retry} />
        ) : (
          <EmptyState
            actionLabel="Clear filters"
            description="Try another category or search phrase."
            icon="search-outline"
            onAction={() => {
              setSearch('');
              router.replace('/catalog');
              setInStockOnly(false);
              setMinPrice(null);
              setMaxPrice(null);
            }}
            title="No matching products"
          />
        )
      }
      ListFooterComponent={footer}
      ListHeaderComponent={header}
      columnWrapperStyle={columns > 1 ? styles.row : undefined}
      contentContainerStyle={styles.listContent}
      data={status === 'success' ? visibleProducts : []}
      key={`catalog-${columns}`}
      keyExtractor={(item) => String(item.id)}
      numColumns={columns}
      refreshControl={Platform.OS === 'web' ? undefined : (
        <RefreshControl colors={[colors.primary]} onRefresh={refresh} refreshing={isRefreshing} tintColor={colors.primary} />
      )}
      renderItem={({ item }) => <ProductCard product={item} width={cardWidth} />}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: 112 },
  headerContent: { paddingBottom: spacing.xl },
  titleRow: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between', marginTop: spacing.lg },
  titleCopy: { flex: 1, maxWidth: 720 },
  eyebrow: { ...typography.caption, color: colors.primaryDark, fontWeight: '800', letterSpacing: 1.1 },
  title: { ...typography.h1, color: colors.text, marginTop: spacing.xs },
  subtitle: { ...typography.body, color: colors.mutedText, marginBottom: spacing.xl, marginTop: spacing.sm },
  demoBanner: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  demoBannerCopy: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: spacing.sm },
  demoBannerText: { ...typography.caption, color: colors.text, flex: 1 },
  demoBannerAction: {
    borderColor: colors.primaryDark,
    borderRadius: radius.pill,
    borderWidth: 1,
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  demoBannerActionText: { ...typography.label, color: colors.primaryDark, fontSize: 12 },
  resultBadge: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.lg, minWidth: 72, padding: spacing.md },
  resultValue: { ...typography.h2, color: colors.primaryDark },
  resultLabel: { ...typography.caption, color: colors.mutedText },
  chipsWrap: { marginBottom: spacing.md, marginTop: spacing.lg },
  productsHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xl },
  productsTitle: { ...typography.h2, color: colors.text },
  filterLabel: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  filterLabelText: { ...typography.label, color: colors.primaryDark },
  row: { gap: spacing.md, marginBottom: spacing.md },
  footer: { alignItems: 'center', paddingBottom: spacing.xl, paddingTop: spacing.lg },
  loadMoreButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.xl,
  },
  loadMoreText: { ...typography.label, color: colors.surface },
  loadMoreError: { ...typography.caption, color: colors.danger, marginBottom: spacing.md, textAlign: 'center' },
  endText: { ...typography.caption, color: colors.mutedText },
  pressed: { opacity: 0.7 },
});
