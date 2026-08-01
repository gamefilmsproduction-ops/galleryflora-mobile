import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import type { AppSupplier } from '@/src/api/suppliers';
import { AppHeader } from '@/src/components/AppHeader';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { Screen } from '@/src/components/Screen';
import { SearchBar } from '@/src/components/SearchBar';
import { SupplierCard } from '@/src/components/SupplierCard';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useDebouncedValue } from '@/src/hooks/useDebouncedValue';
import { useSuppliers } from '@/src/hooks/useSuppliers';
import { useI18n } from '@/src/i18n';

type SupplierSort = 'recommended' | 'top-rated' | 'most-reviewed' | 'newest';

const sortOptions: { label: string; value: SupplierSort }[] = [
  { label: 'Recommended', value: 'recommended' },
  { label: 'Top rated', value: 'top-rated' },
  { label: 'Most reviewed', value: 'most-reviewed' },
  { label: 'Newest', value: 'newest' },
];

function sortSuppliers(suppliers: AppSupplier[], sort: SupplierSort): AppSupplier[] {
  return [...suppliers].sort((left, right) => {
    if (sort === 'top-rated') return (right.rating ?? -1) - (left.rating ?? -1);
    if (sort === 'most-reviewed') return right.reviewCount - left.reviewCount;
    if (sort === 'newest') {
      return new Date(right.registeredAt ?? 0).getTime() - new Date(left.registeredAt ?? 0).getTime();
    }
    const rightPriority = Number(right.trusted) * 2 + Number(right.featured);
    const leftPriority = Number(left.trusted) * 2 + Number(left.featured);
    if (rightPriority !== leftPriority) return rightPriority - leftPriority;
    return new Date(right.registeredAt ?? 0).getTime() - new Date(left.registeredAt ?? 0).getTime();
  });
}

export default function SuppliersScreen() {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SupplierSort>('recommended');
  const [country, setCountry] = useState<string | null>(null);
  const debouncedSearch = useDebouncedValue(search);
  const columns = width < 768 ? 1 : width < 1100 ? 3 : 4;
  const contentWidth = Math.min(width, layout.maxContentWidth) - layout.screenGutter * 2;
  const cardWidth = (contentWidth - spacing.md * (columns - 1)) / columns;
  const {
    hasMore,
    isLoadingMore,
    isRefreshing,
    loadMore,
    message,
    refresh,
    retry,
    status,
    suppliers,
    total,
  } = useSuppliers({ perPage: 6 });

  const countries = useMemo(() => [...new Set(
    suppliers.map((supplier) => supplier.countryName).filter((value): value is string => !!value),
  )].sort(), [suppliers]);

  const visibleSuppliers = useMemo(() => {
    const query = debouncedSearch.trim().toLocaleLowerCase();
    const filtered = suppliers.filter((supplier) => {
      if (country && supplier.countryName !== country) return false;
      if (!query) return true;
      return [supplier.name, supplier.countryName, supplier.location]
        .filter(Boolean)
        .some((value) => value!.toLocaleLowerCase().includes(query));
    });
    return sortSuppliers(filtered, sort);
  }, [country, debouncedSearch, sort, suppliers]);

  const clearSearch = () => {
    setSearch('');
    setCountry(null);
    setSort('recommended');
  };

  const header = (
    <View style={styles.headerContent}>
      <AppHeader />
      <View style={styles.titleRow}>
        <View style={styles.titleCopy}>
          <Text style={styles.eyebrow}>{t('supplier.network')}</Text>
          <Text style={styles.title}>{t('supplier.trustedSubtitle')}</Text>
          <Text style={styles.subtitle}>{t('supplier.discover')}</Text>
        </View>
        {status === 'success' ? (
          <View style={styles.resultBadge}>
            <Text style={styles.resultValue}>{visibleSuppliers.length}{hasMore ? '+' : ''}</Text>
            <Text style={styles.resultLabel}>of {total}</Text>
          </View>
        ) : null}
      </View>

      <SearchBar
        onChangeText={setSearch}
        placeholder={`${t('supplier.network')} · ${t('supplier.country').toLocaleLowerCase()}`}
        value={search}
      />

      <View style={styles.controlsSection}>
        <Text style={styles.controlsLabel}>{t('supplier.sort')}</Text>
        <ScrollView
          contentContainerStyle={styles.chips}
          horizontal
          showsHorizontalScrollIndicator={false}>
          {sortOptions.map((option) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: sort === option.value }}
              key={option.value}
              onPress={() => setSort(option.value)}
              style={({ pressed }) => [styles.chip, sort === option.value && styles.chipActive, pressed && styles.pressed]}>
              <Text style={[styles.chipText, sort === option.value && styles.chipTextActive]}>{option.value === 'recommended' ? t('supplier.recommended') : option.value === 'top-rated' ? t('supplier.topRated') : option.value === 'most-reviewed' ? t('supplier.mostReviewed') : t('supplier.newest')}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {countries.length > 1 ? (
        <View style={styles.controlsSection}>
          <Text style={styles.controlsLabel}>{t('supplier.country')}</Text>
          <ScrollView contentContainerStyle={styles.chips} horizontal showsHorizontalScrollIndicator={false}>
            {[null, ...countries].map((value) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: country === value }}
                key={value ?? 'all'}
                onPress={() => setCountry(value)}
                style={({ pressed }) => [styles.chip, country === value && styles.chipActive, pressed && styles.pressed]}>
                <Text style={[styles.chipText, country === value && styles.chipTextActive]}>{value ?? t('supplier.allCountries')}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.resultsHeading}>
        <Text style={styles.resultsTitle}>{t('supplier.available')}</Text>
        {status === 'success' ? <Text style={styles.resultsCount}>{visibleSuppliers.length} {t('supplier.shown')}</Text> : null}
      </View>
    </View>
  );

  const empty = status === 'loading' ? (
    <View accessibilityLabel={t('supplier.loading')} style={[styles.skeletonGrid, columns > 1 && styles.skeletonGridMulti]}>
      {Array.from({ length: Math.max(columns * 2, 4) }, (_, index) => (
        <View key={index} style={[styles.skeleton, { width: cardWidth }]} />
      ))}
    </View>
  ) : status === 'error' ? (
    <ErrorState message={message ?? undefined} onRetry={retry} />
  ) : (
    <EmptyState
      actionLabel={search || country ? t('catalog.clearFilters') : t('common.reload')}
      description={search || country
        ? t('supplier.tryFilters')
        : t('common.noResults')}
      icon="search-outline"
      onAction={search || country ? clearSearch : refresh}
      title={search || country ? t('common.noResults') : t('supplier.network')}
    />
  );

  const footer = status === 'success' ? (
    <View style={styles.footer}>
      {message ? <Text style={styles.footerError}>{message}</Text> : null}
      {hasMore ? (
        <Pressable
          accessibilityRole="button"
          disabled={isLoadingMore}
          onPress={() => void loadMore()}
          style={({ pressed }) => [styles.loadMore, pressed && styles.pressed]}>
          {isLoadingMore ? <ActivityIndicator color={colors.surface} size="small" /> : null}
          <Text style={styles.loadMoreText}>{isLoadingMore ? 'Loading…' : 'Load more suppliers'}</Text>
        </Pressable>
      ) : visibleSuppliers.length ? <Text style={styles.endText}>All approved suppliers are shown.</Text> : null}
    </View>
  ) : null;
  void footer;

  const localizedFooter = status === 'success' ? (
    <View style={styles.footer}>
      {message ? <Text style={styles.footerError}>{message}</Text> : null}
      {hasMore ? (
        <Pressable
          accessibilityRole="button"
          disabled={isLoadingMore}
          onPress={() => void loadMore()}
          style={({ pressed }) => [styles.loadMore, pressed && styles.pressed]}>
          {isLoadingMore ? <ActivityIndicator color={colors.surface} size="small" /> : null}
          <Text style={styles.loadMoreText}>{isLoadingMore ? t('catalog.loadingMore') : t('catalog.loadMore')}</Text>
        </Pressable>
      ) : visibleSuppliers.length ? <Text style={styles.endText}>{t('supplier.available')}</Text> : null}
    </View>
  ) : null;

  return (
    <Screen scroll={false}>
      <FlatList
        ListEmptyComponent={empty}
        ListFooterComponent={localizedFooter}
        ListHeaderComponent={header}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        contentContainerStyle={styles.listContent}
        data={status === 'success' ? visibleSuppliers : []}
        key={`suppliers-${columns}`}
        keyExtractor={(supplier) => String(supplier.id)}
        numColumns={columns}
        refreshControl={Platform.OS === 'web' ? undefined : (
          <RefreshControl colors={[colors.primary]} onRefresh={refresh} refreshing={isRefreshing} tintColor={colors.primary} />
        )}
        renderItem={({ index, item }) => <SupplierCard entranceIndex={index} supplier={item} width={cardWidth} />}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: 112 },
  headerContent: { paddingBottom: spacing.xl },
  titleRow: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between', marginBottom: spacing.xl, marginTop: spacing.lg },
  titleCopy: { flex: 1, maxWidth: 720 },
  eyebrow: { ...typography.caption, color: colors.primaryDark, fontWeight: '800', letterSpacing: 1.1 },
  title: { ...typography.h1, color: colors.text, marginTop: spacing.xs },
  subtitle: { ...typography.body, color: colors.mutedText, marginTop: spacing.sm },
  resultBadge: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.lg, minWidth: 72, padding: spacing.md },
  resultValue: { ...typography.h2, color: colors.primaryDark },
  resultLabel: { ...typography.caption, color: colors.mutedText },
  controlsSection: { marginTop: spacing.lg },
  controlsLabel: { ...typography.caption, color: colors.mutedText, marginBottom: spacing.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
  chip: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', minHeight: 38, paddingHorizontal: spacing.md },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { ...typography.label, color: colors.mutedText, fontSize: 12 },
  chipTextActive: { color: colors.primaryDark },
  resultsHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xl },
  resultsTitle: { ...typography.h2, color: colors.text },
  resultsCount: { ...typography.caption, color: colors.mutedText },
  row: { gap: spacing.md, marginBottom: spacing.md },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  skeletonGridMulti: { justifyContent: 'space-between' },
  skeleton: { backgroundColor: colors.skeleton, borderRadius: radius.lg, height: 222, marginBottom: spacing.md },
  footer: { alignItems: 'center', paddingBottom: spacing.xl, paddingTop: spacing.lg },
  loadMore: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, flexDirection: 'row', gap: spacing.sm, justifyContent: 'center', minHeight: 48, paddingHorizontal: spacing.xl },
  loadMoreText: { ...typography.label, color: colors.surface },
  footerError: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  endText: { ...typography.caption, color: colors.mutedText },
  pressed: { opacity: 0.68 },
});
