import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { VendorApiError, VendorProductSummary } from '@/src/api/vendor';
import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { EmptyState } from '@/src/components/EmptyState';
import { ProductAvailabilitySwitch } from '@/src/components/account/ProductAvailabilitySwitch';
import { colors, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';
import { useVendorProducts, type VendorAvailabilityFilter } from '@/src/hooks/useVendorProducts';

function errorLabel(error: VendorApiError | null, t: ReturnType<typeof useI18n>['t']) {
  if (!error || error.code === 'unauthorized' || error.code === 'forbidden') return t('account.vendorUnauthorized');
  if (error.code === 'unavailable') return t('account.vendorUnavailable');
  return t('account.vendorInvalid');
}

function formatPrice(item: VendorProductSummary) {
  if (!item.price || !item.currency) return null;
  const amount = Number(item.price.replace(',', '.'));
  return Number.isFinite(amount) ? `${amount.toFixed(2)} ${item.currency}` : null;
}

function availabilityLabel(item: VendorProductSummary) {
  if (typeof item.enabled !== 'boolean' || typeof item.toggleAllowed !== 'boolean') return 'Status unavailable';
  return item.enabled ? 'Active' : 'Disabled';
}

function VendorProductRow({ item, itemError, onToggle, pending, t }: { item: VendorProductSummary; itemError?: VendorApiError; onToggle: (enabled: boolean) => void; pending: boolean; t: ReturnType<typeof useI18n>['t'] }) {
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" onPress={() => router.push(`/product/${item.id}` as never)} style={({ pressed }) => [styles.productHit, pressed && styles.pressed]}>
        {item.image ? <Image contentFit="cover" source={item.image} style={styles.image} /> : <View style={styles.imageFallback} />}
        <View style={styles.copy}>
          <Text numberOfLines={2} style={styles.name}>{item.name}</Text>
          {formatPrice(item) ? <Text style={styles.meta}>{formatPrice(item)}</Text> : null}
          <View style={styles.tags}>
            <Text style={styles.tag}>{availabilityLabel(item)}</Text>
            <Text style={[styles.tag, item.isInStock === false && styles.outOfStock]}>
              {item.isInStock === true ? t('account.inStock') : item.isInStock === false ? t('account.outOfStock') : t('account.stockUnknown')}
            </Text>
          </View>
        </View>
      </Pressable>
      <ProductAvailabilitySwitch accessibilityLabel={typeof item.enabled === 'boolean' ? `${item.enabled ? 'Hide' : 'Show'} ${item.name} in marketplace` : `Change availability for ${item.name}`} enabled={item.enabled} onChange={onToggle} pending={pending} toggleAllowed={item.toggleAllowed} />
      {itemError ? <Text style={styles.itemError}>Availability could not be updated.</Text> : null}
    </View>
  );
}

export default function AccountProductsScreen() {
  const { t } = useI18n();
  const [availability, setAvailability] = useState<VendorAvailabilityFilter>('all');
  const { error, hasMore, isLoadingMore, itemErrors, items, loadMore, refresh, status, toggleAvailability, updatingId } = useVendorProducts(12, availability);
  return (
    <AccountRouteShell descriptionKey="account.vendorProducts" requiredRole="vendor" titleKey="account.menu.products" workspaceTab="products">
      <View style={styles.managementHeader}>
        <Text style={styles.managementText}>Manage which products are visible in the marketplace.</Text>
        {status === 'error' || status === 'unauthorized' ? <Pressable accessibilityRole="button" onPress={refresh} style={styles.refresh}><Text style={styles.refreshText}>{t('common.retry')}</Text></Pressable> : null}
      </View>
      <ScrollView contentContainerStyle={styles.filters} horizontal showsHorizontalScrollIndicator={false} style={styles.filtersScroll}>
        {(['all', 'active', 'disabled', 'out_of_stock'] as VendorAvailabilityFilter[]).map((filter) => (
          <Pressable key={filter} onPress={() => setAvailability(filter)} style={[styles.filter, availability === filter && styles.filterActive]}>
            <Text style={[styles.filterText, availability === filter && styles.filterTextActive]}>{filter === 'out_of_stock' ? t('account.outOfStock') : filter === 'all' ? 'All' : filter === 'active' ? 'Active' : 'Disabled'}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {status === 'loading' ? <ActivityIndicator color={colors.primaryDark} style={styles.loader} /> : null}
      {status === 'error' || status === 'unauthorized' ? <EmptyState actionLabel={t('common.retry')} description={errorLabel(error, t)} icon="lock-closed-outline" onAction={refresh} title={t('common.connectionProblem')} /> : null}
      {status === 'empty' ? <EmptyState description={t('account.productsEmpty')} icon="cube-outline" title={t('common.noResults')} /> : null}
      {items.map((item) => <VendorProductRow item={item} itemError={itemErrors[item.id]} key={item.id} onToggle={(enabled) => void toggleAvailability(item.id, enabled)} pending={updatingId === item.id} t={t} />)}
      {hasMore ? <Pressable accessibilityRole="button" disabled={isLoadingMore} onPress={() => void loadMore()} style={styles.loadMore}><Text style={styles.loadMoreText}>{isLoadingMore ? t('catalog.loadingMore') : t('catalog.loadMore')}</Text></Pressable> : null}
    </AccountRouteShell>
  );
}

const styles = StyleSheet.create({
  managementHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between', marginTop: spacing.md },
  managementText: { ...typography.caption, color: colors.mutedText, flex: 1 },
  filtersScroll: { flexGrow: 0, height: 40, marginTop: spacing.md },
  filters: { alignItems: 'center', gap: spacing.xs, paddingRight: spacing.md },
  filter: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, height: 36, justifyContent: 'center', paddingHorizontal: spacing.md },
  filterActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { ...typography.caption, color: colors.text },
  filterTextActive: { color: colors.surface },
  refresh: { borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  refreshText: { ...typography.caption, color: colors.primaryDark, fontWeight: '700' },
  loader: { marginVertical: spacing.xl },
  card: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, padding: spacing.sm, ...shadows.card },
  productHit: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: spacing.md, minWidth: 0 },
  image: { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, height: 64, width: 64 },
  imageFallback: { backgroundColor: colors.primarySoft, borderRadius: radius.sm, height: 64, width: 64 },
  copy: { flex: 1, minWidth: 0 },
  name: { ...typography.label, color: colors.text },
  meta: { ...typography.caption, color: colors.primaryDark, marginTop: 3 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  tag: { ...typography.caption, backgroundColor: colors.primarySoft, borderRadius: radius.pill, color: colors.primaryDark, overflow: 'hidden', paddingHorizontal: spacing.sm, paddingVertical: 2 },
  outOfStock: { backgroundColor: colors.dangerSoft, color: colors.danger },
  itemError: { ...typography.caption, color: colors.danger, marginLeft: spacing.xs },
  pressed: { opacity: 0.78 },
  loadMore: { alignItems: 'center', alignSelf: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, marginTop: spacing.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  loadMoreText: { ...typography.label, color: colors.surface },
});
