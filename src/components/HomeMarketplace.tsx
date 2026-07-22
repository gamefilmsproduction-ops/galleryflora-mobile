import { router } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { AdvantageGrid } from '@/src/components/AdvantageGrid';
import { AppHeader } from '@/src/components/AppHeader';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { HeroBanner } from '@/src/components/HeroBanner';
import { MarketplaceBenefits } from '@/src/components/MarketplaceBenefits';
import { PopularSuppliers } from '@/src/components/PopularSuppliers';
import { PopularProductsCarousel } from '@/src/components/PopularProductsCarousel';
import { PopularCategoriesCarousel } from '@/src/components/PopularCategoriesCarousel';
import { ProductGridSkeleton } from '@/src/components/ProductGridSkeleton';
import { SearchBar } from '@/src/components/SearchBar';
import { SectionHeader } from '@/src/components/SectionHeader';
import { routes } from '@/src/constants/routes';
import { breakpoints, colors, layout, radius, spacing } from '@/src/constants/theme';
import { useHomeData } from '@/src/hooks/useHomeData';
import type { AppCategory } from '@/src/types/models';

const popularCategoryIdentifiers = [
  { id: 137, name: 'All seasonal', slug: 'all-seasonal-flowers' },
  { id: 133, name: 'Evergreen flowers', slug: 'evergreen-flowers' },
  { id: 145, name: 'Greenery', slug: 'greenery' },
  { id: 93, name: 'Main', slug: 'main' },
  { id: 177, name: 'Packing', slug: 'packing' },
  { id: 160, name: 'Plants', slug: 'plants' },
] as const;

function resolvePopularCategories(categories: AppCategory[]): AppCategory[] {
  return popularCategoryIdentifiers
    .map((identifier) => categories.find((category) => (
      category.id === identifier.id
      || category.slug.toLocaleLowerCase() === identifier.slug
      || category.name.trim().toLocaleLowerCase() === identifier.name.toLocaleLowerCase()
    )))
    .filter((category): category is AppCategory => !!category);
}

export function HomeMarketplace() {
  const { width } = useWindowDimensions();
  const { categories, message, products, retry, status } = useHomeData();
  const isWide = width >= breakpoints.tablet;
  const contentWidth = Math.min(width, layout.maxContentWidth) - layout.screenGutter * 2;
  const productColumns = width >= 1080 ? 4 : 3;
  const wideCardWidth = (contentWidth - spacing.md * (productColumns - 1)) / productColumns;
  const phoneCardWidth = Math.min(220, Math.max(184, width * 0.56));
  const supplierCardWidth = isWide ? 250 : Math.min(250, Math.max(190, contentWidth / 1.58));
  const visibleCategories = resolvePopularCategories(categories);
  const categoryCardWidth = isWide
    ? 160
    : Math.min(160, Math.max(112, (contentWidth - spacing.md * 1.5) / 2.45));
  const openCategory = (category: AppCategory) => {
    router.push({
      pathname: routes.catalog,
      params: {
        category: String(category.id),
        categoryName: category.name,
        categorySlug: category.slug,
      },
    });
  };

  return (
    <View>
      <AppHeader />
      <SearchBar
        onPress={() => router.push(routes.search)}
        placeholder="Search flowers, suppliers or varieties"
      />

      {status === 'loading' ? (
        <View style={styles.loadingSection}>
          <View style={styles.heroSkeleton} />
          <ProductGridSkeleton cardWidth={isWide ? wideCardWidth : phoneCardWidth} columns={isWide ? productColumns : 2} />
        </View>
      ) : null}

      {status === 'error' ? <ErrorState message={message ?? undefined} onRetry={retry} /> : null}

      {status === 'empty' ? (
        <EmptyState
          actionLabel="Reload marketplace"
          description="The Store API returned no categories or products."
          icon="flower-outline"
          onAction={retry}
          title="Marketplace is updating"
        />
      ) : null}

      {status === 'success' ? (
        <>
          <HeroBanner
            isWide={isWide}
            onBecomeSupplier={() => router.push(routes.suppliers)}
            onFindFlowers={() => router.push(routes.catalog)}
          />

          <MarketplaceBenefits />

          <View style={styles.section}>
            <PopularSuppliers
              cardWidth={supplierCardWidth}
              onViewAll={() => router.push(routes.suppliers)}
            />
          </View>

          <View style={styles.section}>
            <SectionHeader
              actionLabel="All categories"
              actionVariant="outline"
              onAction={() => router.push(routes.catalog)}
              subtitle="Browse the current GalleryFlora assortment"
              title="Popular categories"
            />
            <PopularCategoriesCarousel
              cardWidth={categoryCardWidth}
              categories={visibleCategories}
              onCategoryPress={openCategory}
            />
          </View>

          <View style={styles.section}>
            <PopularProductsCarousel
              onViewAll={() => router.push(routes.catalog)}
              products={products}
              viewportWidth={contentWidth}
            />
          </View>

          <View style={styles.sectionLast}>
            <SectionHeader
              subtitle="Professional sourcing from discovery to delivery"
              title="Built for flower businesses"
            />
            <AdvantageGrid />
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  loadingSection: { gap: spacing.xl, marginTop: spacing.lg },
  heroSkeleton: { backgroundColor: colors.skeleton, borderRadius: radius.xl, height: 320 },
  section: { marginTop: spacing.xxl },
  sectionLast: { marginBottom: spacing.xl, marginTop: spacing.xxl },
});
