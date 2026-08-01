import { router } from 'expo-router';
import { FlatList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { AppHeader } from '@/src/components/AppHeader';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { ProductCard } from '@/src/components/ProductCard';
import { ProductGridSkeleton } from '@/src/components/ProductGridSkeleton';
import { routes } from '@/src/constants/routes';
import { colors, layout, spacing, typography } from '@/src/constants/theme';
import { useFavoriteProducts } from '@/src/hooks/useFavoriteProducts';
import { useI18n } from '@/src/i18n';

export function FavoritesMarketplace() {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const { message, products, retry, status } = useFavoriteProducts();
  const columns = width < 768 ? 1 : width < 1100 ? 2 : 3;
  const contentWidth = Math.min(width, layout.maxContentWidth) - layout.screenGutter * 2;
  const cardWidth = (contentWidth - spacing.md * (columns - 1)) / columns;

  const header = (
    <View style={styles.header}>
      <AppHeader />
      <Text style={styles.eyebrow}>{t('favorites.collection')}</Text>
      <Text style={styles.title}>{t('nav.favorites')}</Text>
      <Text style={styles.subtitle}>
        {products.length ? `${products.length} ${t('catalog.products')} ${t('favorites.savedForLater')}` : t('favorites.keepClose')}
      </Text>
    </View>
  );

  return (
    <FlatList
      ListEmptyComponent={
        status === 'loading' ? (
          <ProductGridSkeleton cardWidth={cardWidth} columns={columns} />
        ) : status === 'error' ? (
          <ErrorState message={message ?? undefined} onRetry={retry} />
        ) : (
          <EmptyState
            actionLabel={t('favorites.browseCatalog')}
            description={t('favorites.tapHeart')}
            icon="heart-outline"
            onAction={() => router.push(routes.catalog)}
            title={t('favorites.emptyTitle')}
          />
        )
      }
      ListHeaderComponent={header}
      columnWrapperStyle={columns > 1 ? styles.row : undefined}
      contentContainerStyle={styles.content}
      data={status === 'success' ? products : []}
      key={`favorites-${columns}`}
      keyExtractor={(item) => String(item.id)}
      numColumns={columns}
      renderItem={({ index, item }) => <ProductCard entranceIndex={index} product={item} width={cardWidth} />}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 112 },
  header: { paddingBottom: spacing.xl },
  eyebrow: { ...typography.caption, color: colors.primaryDark, fontWeight: '800', letterSpacing: 1.1, marginTop: spacing.xl },
  title: { ...typography.h1, color: colors.text, marginTop: spacing.xs },
  subtitle: { ...typography.body, color: colors.mutedText, marginTop: spacing.sm },
  row: { gap: spacing.md, marginBottom: spacing.md },
});
