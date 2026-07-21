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
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useCatalogProducts, type CatalogSort } from '@/src/hooks/useCatalogProducts';
import { useDebouncedValue } from '@/src/hooks/useDebouncedValue';

function parseCategory(value: string | string[] | undefined): number | null {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return null;
  const parsed = Number(rawValue);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function CatalogMarketplace() {
  const params = useLocalSearchParams<{ category?: string | string[] }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const selectedCategory = parseCategory(params.category);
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

  const applyFilters = (nextFilters: CatalogFilters) => {
    setInStockOnly(nextFilters.inStockOnly);
    setMinPrice(nextFilters.minPrice);
    setMaxPrice(nextFilters.maxPrice);
    router.setParams({ category: nextFilters.categoryId ? String(nextFilters.categoryId) : '' });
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
      <SearchBar
        onChangeText={setSearch}
        placeholder="Search flowers or varieties"
        value={search}
      />
      <View style={styles.chipsWrap}>
        <CategoryChips
          categories={categories.filter((category) => category.productCount > 0)}
          onSelect={(id) => router.setParams({ category: id ? String(id) : '' })}
          selectedId={selectedCategory}
        />
      </View>
      <CatalogControls
        categories={categories.filter((category) => category.productCount > 0)}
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
              router.setParams({ category: '' });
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
