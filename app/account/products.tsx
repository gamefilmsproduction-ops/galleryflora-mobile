import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { ProductAvailabilitySwitch } from '@/src/components/account/ProductAvailabilitySwitch';
import { EmptyState } from '@/src/components/EmptyState';
import { colors, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';
import { useVendorProducts, type VendorAvailabilityFilter } from '@/src/hooks/useVendorProducts';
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

function VendorProductRow({ item, onToggle, pending, t }: { item: VendorProductSummary; onToggle: (enabled: boolean) => void; pending: boolean; t: ReturnType<typeof useI18n>['t'] }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/product/${item.id}` as never)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      {item.image ? <Image contentFit="cover" source={item.image} style={styles.image} /> : <View style={styles.imageFallback} />}
      <View style={styles.copy}>
        <Text numberOfLines={2} style={styles.name}>{item.name}</Text>
        <Text style={styles.meta}>{item.price ? `${item.price}${item.currency ? ` ${item.currency}` : ''}` : '—'}</Text>
        <View style={styles.tags}>
          <Text style={styles.tag}>{statusLabel(item, t)}</Text>
          <Text style={[styles.tag, item.isInStock === false && styles.outOfStock]}>
            {item.isInStock === true ? t('account.inStock') : item.isInStock === false ? t('account.outOfStock') : t('account.stockUnknown')}
          </Text>
        </View>
      </View>
      {item.toggleAllowed ? <ProductAvailabilitySwitch enabled={item.enabled} onChange={onToggle} pending={pending} /> : null}
    </Pressable>
  );
}

export default function AccountProductsScreen() {
  const { t } = useI18n();
  const [availability, setAvailability] = useState<VendorAvailabilityFilter>('all');
  const { error, hasMore, isLoadingMore, items, loadMore, refresh, status, toggleAvailability, updatingId } = useVendorProducts(12, availability);
  return (
    <AccountRouteShell descriptionKey="account.productsReadOnlyDescription" requiredRole="vendor" titleKey="account.menu.products" workspaceTab="products">
      <View style={styles.toolbar}>
        <Text style={styles.readOnly}>{t('account.readOnly')}</Text>
        <Pressable accessibilityRole="button" onPress={refresh} style={styles.refresh}><Text style={styles.refreshText}>{t('common.retry')}</Text></Pressable>
      </View>
      <View style={styles.filters}>{(['all', 'active', 'disabled', 'out_of_stock'] as VendorAvailabilityFilter[]).map((filter) => <Pressable key={filter} onPress={() => setAvailability(filter)} style={[styles.filter, availability === filter && styles.filterActive]}><Text style={[styles.filterText, availability === filter && styles.filterTextActive]}>{filter === 'out_of_stock' ? t('account.outOfStock') : filter === 'all' ? 'All' : filter === 'active' ? t('account.inStock') : t('account.statusDraft')}</Text></Pressable>)}</View>
      {status === 'loading' ? <ActivityIndicator color={colors.primaryDark} style={styles.loader} /> : null}
      {status === 'error' || status === 'unauthorized' ? <EmptyState actionLabel={t('common.retry')} description={errorLabel(error, t)} icon="lock-closed-outline" onAction={refresh} title={t('common.connectionProblem')} /> : null}
      {status === 'empty' ? <EmptyState description={t('account.productsEmpty')} icon="cube-outline" title={t('common.noResults')} /> : null}
      {items.map((item) => <VendorProductRow item={item} key={item.id} onToggle={(enabled) => void toggleAvailability(item.id, enabled)} pending={updatingId === item.id} t={t} />)}
      {hasMore ? <Pressable accessibilityRole="button" disabled={isLoadingMore} onPress={() => void loadMore()} style={styles.loadMore}><Text style={styles.loadMoreText}>{isLoadingMore ? t('catalog.loadingMore') : t('catalog.loadMore')}</Text></Pressable> : null}
    </AccountRouteShell>
  );
}

const styles = StyleSheet.create({
  toolbar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.md },
  filter: { borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  filterActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { ...typography.caption, color: colors.text },
  filterTextActive: { color: colors.surface },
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
