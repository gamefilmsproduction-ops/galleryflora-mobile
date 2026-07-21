import { router } from 'expo-router';
import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AdvantageGrid } from '@/src/components/AdvantageGrid';
import { AppHeader } from '@/src/components/AppHeader';
import { CategoryCard } from '@/src/components/CategoryCard';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { HeroBanner } from '@/src/components/HeroBanner';
import { PopularProductsCarousel } from '@/src/components/PopularProductsCarousel';
import { ProductGridSkeleton } from '@/src/components/ProductGridSkeleton';
import { SearchBar } from '@/src/components/SearchBar';
import { SectionHeader } from '@/src/components/SectionHeader';
import { routes } from '@/src/constants/routes';
import { breakpoints, colors, layout, radius, spacing } from '@/src/constants/theme';
import { useHomeData } from '@/src/hooks/useHomeData';
import type { AppCategory } from '@/src/types/models';

export function HomeMarketplace() {
  const { width } = useWindowDimensions();
  const { categories, message, products, retry, status } = useHomeData();
  const isWide = width >= breakpoints.tablet;
  const contentWidth = Math.min(width, layout.maxContentWidth) - layout.screenGutter * 2;
  const productColumns = width >= 1080 ? 4 : 3;
  const wideCardWidth = (contentWidth - spacing.md * (productColumns - 1)) / productColumns;
  const phoneCardWidth = Math.min(220, Math.max(184, width * 0.56));
  const visibleCategories = categories.filter((category) => category.productCount > 0).slice(0, 12);
  const heroAsset = products.find((product) => product.images.length)?.images[0];
  const heroImage = heroAsset?.url;

  const openCategory = (category: AppCategory) => {
    router.push({ pathname: routes.catalog, params: { category: String(category.id) } });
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
          <HeroBanner imageUrl={heroImage} isWide={isWide} onAction={() => router.push(routes.catalog)} />

          <View style={styles.section}>
            <SectionHeader
              actionLabel="View all"
              onAction={() => router.push(routes.catalog)}
              subtitle="Browse the current wholesale assortment"
              title="Shop by category"
            />
            <FlatList
              contentContainerStyle={styles.horizontalContent}
              data={visibleCategories}
              horizontal
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => <CategoryCard category={item} onPress={() => openCategory(item)} />}
              showsHorizontalScrollIndicator={false}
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
  horizontalContent: { gap: spacing.md, paddingBottom: spacing.md, paddingRight: spacing.lg },
});
