import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { EmptyState } from '@/src/components/EmptyState';
import { colors, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';
import { useVendorProducts } from '@/src/hooks/useVendorProducts';
import type { VendorApiError, VendorProductSummary } from '@/src/api/vendor';

function statusLabel(item: VendorProductSummary, t: ReturnType<typeof useI18n>['t']) {
  const status = item.status.toLowerCase();
  if (status === 'publish' || status === 'published') return t('account.statusPublished');
  if (status === 'pending') return t('account.statusPending');
  if (status === 'draft') return t('account.statusDraft');
  return t('account.statusUnknown');
}

function errorLabel(error: VendorApiError | null, t: ReturnType<typeof useI18n>['t']) {
  if (!error || error.code === 'unauthorized' || error.code === 'forbidden') return t('account.vendorUnauthorized');
  if (error.code === 'unavailable') return t('account.vendorUnavailable');
  return t('account.vendorInvalid');
}

function VendorProductRow({ item, t }: { item: VendorProductSummary; t: ReturnType<typeof useI18n>['t'] }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/product/${item.id}` as never)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      {item.image ? <Image contentFit="cover" source={item.image} style={styles.image} /> : <View style={styles.imageFallback} />}
      <View style={styles.copy}>
        <Text numberOfLines={2} style={styles.name}>{item.name}</Text>
        <Text style={styles.meta}>{item.price ?? '—'}</Text>
        <View style={styles.tags}>
          <Text style={styles.tag}>{statusLabel(item, t)}</Text>
          <Text style={[styles.tag, item.isInStock === false && styles.outOfStock]}>
            {item.isInStock === true ? t('account.inStock') : item.isInStock === false ? t('account.outOfStock') : t('account.stockUnknown')}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export default function AccountProductsScreen() {
  const { t } = useI18n();
  const { error, hasMore, isLoadingMore, items, loadMore, refresh, status } = useVendorProducts();
  return (
    <AccountRouteShell descriptionKey="account.productsReadOnlyDescription" requiredRole="vendor" titleKey="account.menu.products">
      <View style={styles.toolbar}>
        <Text style={styles.readOnly}>{t('account.readOnly')}</Text>
        <Pressable accessibilityRole="button" onPress={refresh} style={styles.refresh}><Text style={styles.refreshText}>{t('common.retry')}</Text></Pressable>
      </View>
      {status === 'loading' ? <ActivityIndicator color={colors.primaryDark} style={styles.loader} /> : null}
      {status === 'error' || status === 'unauthorized' ? <EmptyState actionLabel={t('common.retry')} description={errorLabel(error, t)} icon="lock-closed-outline" onAction={refresh} title={t('common.connectionProblem')} /> : null}
      {status === 'empty' ? <EmptyState description={t('account.productsEmpty')} icon="cube-outline" title={t('common.noResults')} /> : null}
      {items.map((item, index) => <VendorProductRow item={item} key={`${item.id}-${index}`} t={t} />)}
      {hasMore ? <Pressable accessibilityRole="button" disabled={isLoadingMore} onPress={() => void loadMore()} style={styles.loadMore}><Text style={styles.loadMoreText}>{isLoadingMore ? t('catalog.loadingMore') : t('catalog.loadMore')}</Text></Pressable> : null}
    </AccountRouteShell>
  );
}

const styles = StyleSheet.create({
  toolbar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
  readOnly: { ...typography.caption, color: colors.primaryDark, fontWeight: '700', textTransform: 'uppercase' },
  refresh: { borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  refreshText: { ...typography.caption, color: colors.primaryDark, fontWeight: '700' },
  loader: { marginVertical: spacing.xl },
  card: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm, padding: spacing.sm, ...shadows.card },
  image: { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, height: 64, width: 64 },
  imageFallback: { backgroundColor: colors.primarySoft, borderRadius: radius.sm, height: 64, width: 64 },
  copy: { flex: 1, minWidth: 0 },
  name: { ...typography.label, color: colors.text },
  meta: { ...typography.caption, color: colors.primaryDark, marginTop: 3 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  tag: { ...typography.caption, backgroundColor: colors.primarySoft, borderRadius: radius.pill, color: colors.primaryDark, overflow: 'hidden', paddingHorizontal: spacing.sm, paddingVertical: 2 },
  outOfStock: { backgroundColor: colors.dangerSoft, color: colors.danger },
  pressed: { opacity: 0.78 },
  loadMore: { alignItems: 'center', alignSelf: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, marginTop: spacing.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  loadMoreText: { ...typography.label, color: colors.surface },
});
