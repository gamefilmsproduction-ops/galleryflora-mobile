import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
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
  getSupplierProducts,
  type AppSupplier,
  type AppSupplierProduct,
} from '@/src/api/suppliers';
import { EmptyState } from '@/src/components/EmptyState';
import { ErrorState } from '@/src/components/ErrorState';
import { Screen } from '@/src/components/Screen';
import { colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';

const PAGE_SIZE = 12;

function parseSupplierId(value: string | string[] | undefined): number | null {
  const rawValue = Array.isArray(value) ? value[0] : value;
  const parsed = Number(rawValue);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export default function SupplierDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const supplierId = parseSupplierId(id);
  const { width } = useWindowDimensions();
  const columns = width < 768 ? 2 : width < 1100 ? 3 : 4;
  const contentWidth = Math.min(width, layout.maxContentWidth) - layout.screenGutter * 2;
  const productWidth = (contentWidth - spacing.md * (columns - 1)) / columns;
  const [supplier, setSupplier] = useState<AppSupplier | null>(null);
  const [products, setProducts] = useState<AppSupplierProduct[]>([]);
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [requestKey, setRequestKey] = useState(0);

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
        const [nextSupplier, productPage] = await Promise.all([
          getSupplier(supplierId, controller.signal),
          getSupplierProducts(supplierId, 1, PAGE_SIZE, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setSupplier(nextSupplier);
        setProducts(productPage.items);
        setPage(1);
        setTotalProducts(productPage.total);
        setTotalPages(productPage.totalPages);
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

  const loadMore = useCallback(async () => {
    if (!supplierId || isLoadingMore || page >= totalPages) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    setMessage(null);
    try {
      const response = await getSupplierProducts(supplierId, nextPage, PAGE_SIZE);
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
      <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
        <Ionicons color={colors.text} name="arrow-back" size={22} />
      </Pressable>
      <Text numberOfLines={1} style={styles.routeTitle}>Supplier profile</Text>
      <View style={styles.headerSpacer} />
    </View>
  );

  if (status === 'loading') {
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ headerShown: false }} />
        {routeHeader}
        <View accessibilityLabel="Loading supplier" style={styles.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>Loading supplier profile…</Text>
        </View>
      </Screen>
    );
  }

  if (status === 'error' || !supplier) {
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ headerShown: false }} />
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
              {supplier.trusted ? <View style={styles.profileBadge}><Ionicons color={colors.primaryDark} name="shield-checkmark-outline" size={15} /><Text style={styles.profileBadgeText}>Trusted</Text></View> : null}
              {supplier.featured ? <View style={styles.profileBadge}><Ionicons color={colors.primaryDark} name="sparkles-outline" size={15} /><Text style={styles.profileBadgeText}>Featured</Text></View> : null}
            </View>
          </View>
          {supplier.rating !== null && supplier.reviewCount > 0 ? (
            <View style={styles.ratingRow}>
              <Ionicons color={colors.star} name="star" size={16} />
              <Text style={styles.ratingValue}>{supplier.rating.toFixed(1)}</Text>
              <Text style={styles.ratingCount}>{supplier.reviewCount} reviews</Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.productsHeading}>
        <View>
          <Text style={styles.productsEyebrow}>LIVE ASSORTMENT</Text>
          <Text style={styles.productsTitle}>Supplier products</Text>
        </View>
        <View style={styles.productCountBadge}>
          <Text style={styles.productCountValue}>{totalProducts}</Text>
          <Text style={styles.productCountLabel}>products</Text>
        </View>
      </View>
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
      ) : products.length ? <Text style={styles.endText}>All loaded supplier products are shown.</Text> : null}
    </View>
  );

  return (
    <Screen scroll={false}>
      <Stack.Screen options={{ headerShown: false }} />
      <FlatList
        ListEmptyComponent={(
          <EmptyState
            description="This supplier has no publicly listed products right now."
            icon="flower-outline"
            title="No products available"
          />
        )}
        ListFooterComponent={footer}
        ListHeaderComponent={header}
        columnWrapperStyle={styles.productRow}
        contentContainerStyle={styles.listContent}
        data={products}
        key={`supplier-products-${columns}`}
        keyExtractor={(product) => String(product.id)}
        numColumns={columns}
        renderItem={({ item }) => (
          <Pressable
            accessibilityLabel={`View ${item.name}`}
            accessibilityRole="button"
            onPress={() => router.push(`/product/${item.id}`)}
            style={({ pressed }) => [styles.productCard, { width: productWidth }, pressed && styles.pressed]}>
            <View style={[styles.productImageWrap, { height: Math.max(110, Math.min(170, productWidth * 0.78)) }]}>
              {item.imageUrl ? (
                <Image accessibilityLabel={item.imageAlt} cachePolicy="memory-disk" contentFit="cover" source={item.imageUrl} style={styles.image} transition={180} />
              ) : (
                <View style={styles.productFallback}><Ionicons color={colors.primaryDark} name="flower-outline" size={30} /></View>
              )}
            </View>
            <View style={styles.productBody}>
              <Text numberOfLines={2} style={styles.productName}>{item.name}</Text>
              <View style={styles.productAction}><Text style={styles.productActionText}>View product</Text><Ionicons color={colors.primaryDark} name="arrow-forward" size={15} /></View>
            </View>
          </Pressable>
        )}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: spacing.xxl },
  routeHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between', minHeight: 68, paddingVertical: spacing.sm },
  routeTitle: { ...typography.h2, color: colors.text, flex: 1, textAlign: 'center' },
  headerButton: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  headerSpacer: { height: layout.minTouchTarget, width: layout.minTouchTarget },
  loading: { alignItems: 'center', flex: 1, gap: spacing.md, justifyContent: 'center' },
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
  productCountBadge: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.lg, minWidth: 76, padding: spacing.sm },
  productCountValue: { ...typography.h2, color: colors.primaryDark },
  productCountLabel: { ...typography.caption, color: colors.mutedText },
  productRow: { gap: spacing.md, marginBottom: spacing.md },
  productCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden', ...shadows.card },
  productImageWrap: { backgroundColor: colors.primarySoft, width: '100%' },
  productFallback: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  productBody: { minHeight: 96, padding: spacing.md },
  productName: { ...typography.label, color: colors.text, minHeight: 40 },
  productAction: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm },
  productActionText: { ...typography.label, color: colors.primaryDark, fontSize: 12 },
  footer: { alignItems: 'center', paddingBottom: spacing.xl, paddingTop: spacing.lg },
  loadMore: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, flexDirection: 'row', gap: spacing.sm, justifyContent: 'center', minHeight: 48, paddingHorizontal: spacing.xl },
  loadMoreText: { ...typography.label, color: colors.surface },
  footerError: { ...typography.caption, color: colors.danger, marginBottom: spacing.md },
  endText: { ...typography.caption, color: colors.mutedText },
  pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] },
});
