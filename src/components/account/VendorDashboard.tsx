import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { VendorApiError, VendorOrderSummary, VendorProductSummary } from '@/src/api/vendor';
import { EmptyState } from '@/src/components/EmptyState';
import { LoadingSkeleton } from '@/src/components/LoadingSkeleton';
import { Screen } from '@/src/components/Screen';
import { AccountHeader } from '@/src/components/account/AccountHeader';
import { AccountScreenHeader } from '@/src/components/account/AccountScreenHeader';
import { ProductAvailabilitySwitch } from '@/src/components/account/ProductAvailabilitySwitch';
import { OrderChatAction } from '@/src/components/account/OrderChatAction';
import { SellerWorkspaceNav } from '@/src/components/account/SellerWorkspaceNav';
import { FulfillmentStatus } from '@/src/components/account/FulfillmentStatus';
import { colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useVendorOrders } from '@/src/hooks/useVendorOrders';
import { useVendorProducts } from '@/src/hooks/useVendorProducts';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n } from '@/src/i18n';

const STATUS_FILTERS = ['all', 'new', 'accepted', 'preparing', 'ready_for_dispatch', 'handed_to_delivery'] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

function normalizeStatus(value: string) {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function orderMatchesFilter(order: VendorOrderSummary, filter: StatusFilter) {
  if (filter === 'all') return true;
  const status = normalizeStatus(order.status);
  if (filter === 'preparing' && status === 'processing') return true;
  if (filter === 'new' && status === 'pending') return true;
  return status === filter;
}

function formatDate(value: string | null, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString();
}

const CURRENCY_SYMBOLS: Record<string, string> = { EUR: '€', GBP: '£', USD: '$' };

function formatMoney(value: string | null, currency: string | null) {
  if (!value || !currency) return null;
  const amountMatch = value.replace(',', '.').match(/-?\d+(?:\.\d{1,2})?/);
  const code = currency.trim().toUpperCase();
  if (!amountMatch || !CURRENCY_SYMBOLS[code]) return null;
  const amount = Number(amountMatch[0]);
  return Number.isFinite(amount) ? `${CURRENCY_SYMBOLS[code]}${amount.toFixed(2)}` : null;
}

function formatProductPrice(item: VendorProductSummary) {
  if (!item.price || !item.currency) return null;
  const amount = Number(item.price.replace(',', '.'));
  return Number.isFinite(amount) ? `${amount.toFixed(2)} ${item.currency}` : null;
}

function availabilityLabel(item: VendorProductSummary) {
  if (typeof item.enabled !== 'boolean' || typeof item.toggleAllowed !== 'boolean') return 'Status unavailable';
  return item.enabled ? 'Active' : 'Disabled';
}

function errorLabel(error: VendorApiError | null, t: ReturnType<typeof useI18n>['t']) {
  if (!error || error.code === 'unauthorized' || error.code === 'forbidden') return t('account.vendorUnauthorized');
  if (error.code === 'unavailable') return t('account.vendorUnavailable');
  return t('account.vendorInvalid');
}

function MetricCard({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text numberOfLines={2} style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function VendorOrderCard({ item, dateFallback }: { item: VendorOrderSummary; dateFallback: string }) {
  const lineSummary = item.lineItems.slice(0, 2).map((line) => `${line.name} ×${line.quantity}`).join(', ');
  const itemCount = item.lineItems.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <View style={styles.orderCard}>
      <View style={styles.orderThumbnail}><Ionicons color={colors.primaryDark} name="receipt-outline" size={24} /></View>
      <View style={styles.orderCopy}>
        <View style={styles.orderTopRow}>
          <Text numberOfLines={1} style={styles.orderNumber}>{item.number}</Text>
          <FulfillmentStatus status={item.status} />
        </View>
        <Text style={styles.orderDate}>{formatDate(item.date, dateFallback)}</Text>
        {lineSummary ? <Text numberOfLines={2} style={styles.orderLines}>{lineSummary}</Text> : null}
        <View style={styles.orderMeta}>
          {itemCount ? <Text style={styles.orderMetaText}>{itemCount} {itemCount === 1 ? 'item' : 'items'}</Text> : null}
          {formatMoney(item.total, item.currency) ? <Text style={styles.orderTotal}>{formatMoney(item.total, item.currency)}</Text> : null}
        </View>
        <OrderChatAction audience="buyer" orderId={item.id} orderNumber={item.number} />
      </View>
    </View>
  );
}

function VendorProductPreview({ item, itemError, onToggle, pending, t }: { item: VendorProductSummary; itemError?: VendorApiError; onToggle: (enabled: boolean) => void; pending: boolean; t: ReturnType<typeof useI18n>['t'] }) {
  const formattedPrice = formatProductPrice(item);
  return (
    <View style={styles.productPreview}>
      <Pressable accessibilityRole="button" onPress={() => router.push(`/product/${item.id}` as never)} style={({ pressed }) => [styles.productHit, pressed && styles.pressed]}>
        {item.image ? <Image contentFit="cover" source={item.image} style={styles.productImage} /> : <View style={styles.productImageFallback}><Ionicons color={colors.primaryDark} name="flower-outline" size={20} /></View>}
        <View style={styles.productCopy}>
          <Text numberOfLines={1} style={styles.productName}>{item.name}</Text>
          {formattedPrice ? <Text style={styles.productPrice}>{formattedPrice}</Text> : null}
          <View style={styles.productTags}>
            <Text style={styles.productTag}>{availabilityLabel(item)}</Text>
            <Text style={[styles.productTag, item.isInStock === false && styles.productTagOut]}>{item.isInStock === false ? t('account.outOfStock') : item.isInStock === true ? t('account.inStock') : t('account.stockUnknown')}</Text>
          </View>
        </View>
      </Pressable>
      <ProductAvailabilitySwitch accessibilityLabel={typeof item.enabled === 'boolean' ? `${item.enabled ? 'Hide' : 'Show'} ${item.name} in marketplace` : `Change availability for ${item.name}`} enabled={item.enabled} onChange={onToggle} pending={pending} toggleAllowed={item.toggleAllowed} />
      {itemError ? <Text style={styles.productError}>Availability could not be updated.</Text> : null}
    </View>
  );
}

function DashboardEmptyState({ onViewOrders, t }: { onViewOrders: () => void; t: ReturnType<typeof useI18n>['t'] }) {
  return (
    <View style={styles.compactEmpty}>
      <View style={styles.compactEmptyIcon}><Ionicons color={colors.primaryDark} name="receipt-outline" size={22} /></View>
      <View style={styles.compactEmptyCopy}>
        <Text style={styles.compactEmptyTitle}>No orders yet</Text>
        <Text style={styles.compactEmptyDescription}>New wholesale orders will appear here.</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={onViewOrders} style={({ pressed }) => [styles.compactEmptyAction, pressed && styles.pressed]}>
        <Text style={styles.compactEmptyActionText}>View orders</Text>
        <Ionicons color={colors.primaryDark} name="arrow-forward" size={16} />
      </Pressable>
    </View>
  );
}

function StatusTabs({ active, counts, onChange }: { active: StatusFilter; counts: Map<string, number>; onChange: (filter: StatusFilter) => void }) {
  return (
    <ScrollView contentContainerStyle={styles.tabsContent} horizontal showsHorizontalScrollIndicator={false}>
      {STATUS_FILTERS.map((filter) => {
        const count = filter === 'all' ? counts.get('all') ?? 0 : counts.get(filter) ?? 0;
        const label = filter === 'all' ? 'All' : filter === 'ready_for_dispatch' ? 'Ready' : filter === 'handed_to_delivery' ? 'Delivered' : filter.charAt(0).toUpperCase() + filter.slice(1);
        return (
          <Pressable accessibilityRole="tab" accessibilityState={{ selected: active === filter }} key={filter} onPress={() => onChange(filter)} style={[styles.tab, active === filter && styles.tabActive]}>
            <Text style={[styles.tabText, active === filter && styles.tabTextActive]}>{label}</Text>
            <Text style={[styles.tabCount, active === filter && styles.tabTextActive]}>{count}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function VendorDashboard() {
  const { signOut, store, user } = useAuth();
  const { t } = useI18n();
  const orders = useVendorOrders();
  const products = useVendorProducts();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filteredOrders = useMemo(() => orders.items.filter((item) => orderMatchesFilter(item, statusFilter)), [orders.items, statusFilter]);
  const orderCounts = useMemo(() => {
    const counts = new Map<string, number>([['all', orders.items.length]]);
    orders.items.forEach((item) => {
      const status = normalizeStatus(item.status);
      const mapped = status === 'processing' ? 'preparing' : status === 'pending' ? 'new' : status;
      counts.set(mapped, (counts.get(mapped) ?? 0) + 1);
    });
    return counts;
  }, [orders.items]);

  if (!user) return null;
  const logout = async () => { await signOut(); router.replace('/login' as never); };
  const ordersLoading = orders.status === 'loading';
  const productsLoading = products.status === 'loading';
  const ordersFailed = orders.status === 'error' || orders.status === 'unauthorized';
  const productsFailed = products.status === 'error' || products.status === 'unauthorized';
  const ordersHasData = orders.status === 'success' || orders.status === 'empty';
  const productsHaveData = products.status === 'success' || products.status === 'empty';
  const activeProducts = productsHaveData ? products.items.filter((item) => item.enabled === true).length : null;
  const openOrders = () => router.push('/account/orders' as never);
  const openProducts = () => router.push('/account/products' as never);
  const openSettings = () => router.push('/account/settings' as never);

  return (
    <Screen bottomBar={<SellerWorkspaceNav active="dashboard" />} style={styles.dashboardContent}>
      <AccountScreenHeader showBack={false} titleKey="account.vendorPreview" />
      <AccountHeader onLogout={() => void logout()} onSettings={openSettings} store={store} user={user} />

      {(ordersLoading || productsLoading) ? <LoadingSkeleton /> : (
        <View style={styles.metricsGrid}>
          <MetricCard label={t('account.vendorProducts')} value={productsHaveData ? products.total : '—'} />
          <MetricCard label={t('account.vendorOrders')} value={ordersHasData ? orders.total : '—'} />
          <MetricCard label="Active" value={activeProducts ?? '—'} />
        </View>
      )}

      <View style={styles.sectionHeader}>
        <View style={styles.sectionCopy}><Text style={styles.sectionTitle}>{t('account.vendorOrders')}</Text><Text style={styles.sectionSubtitle}>Manage and track your wholesale orders.</Text></View>
        <Pressable accessibilityRole="button" onPress={openOrders} style={styles.sectionAction}><Text style={styles.sectionActionText}>{t('account.menu.orders')}</Text></Pressable>
      </View>

      {ordersFailed ? <EmptyState actionLabel={t('common.retry')} description={errorLabel(orders.error, t)} icon="cloud-offline-outline" onAction={orders.refresh} title={t('common.connectionProblem')} /> : null}
      {ordersLoading ? <LoadingSkeleton /> : null}
      {orders.status === 'empty' ? <DashboardEmptyState onViewOrders={openOrders} t={t} /> : null}
      {orders.status === 'success' ? (
        <>
          <StatusTabs active={statusFilter} counts={orderCounts} onChange={setStatusFilter} />
          {filteredOrders.length ? filteredOrders.slice(0, 3).map((item) => <VendorOrderCard dateFallback={t('account.dateUnknown')} item={item} key={item.id} />) : <DashboardEmptyState onViewOrders={openOrders} t={t} />}
          {orders.items.length > 3 ? <Pressable accessibilityRole="button" onPress={openOrders} style={styles.viewAll}><Text style={styles.viewAllText}>{t('account.menu.orders')}</Text><Ionicons color={colors.primaryDark} name="arrow-forward" size={16} /></Pressable> : null}
        </>
      ) : null}

      <View style={styles.sectionHeader}>
        <View style={styles.sectionCopy}><Text style={styles.sectionTitle}>{t('account.vendorProducts')}</Text><Text style={styles.sectionSubtitle}>Manage which products are visible in the marketplace.</Text></View>
        <Pressable accessibilityRole="button" onPress={openProducts} style={styles.sectionAction}><Text style={styles.sectionActionText}>{t('account.menu.products')}</Text></Pressable>
      </View>
      {productsFailed ? <EmptyState actionLabel={t('common.retry')} description={errorLabel(products.error, t)} icon="cloud-offline-outline" onAction={products.refresh} title={t('common.connectionProblem')} /> : null}
      {productsLoading ? <LoadingSkeleton /> : null}
      {products.status === 'empty' ? <EmptyState description={t('account.productsEmpty')} icon="cube-outline" title={t('common.noResults')} /> : null}
      {products.status === 'success' ? products.items.slice(0, 3).map((item) => <VendorProductPreview item={item} itemError={products.itemErrors[item.id]} key={item.id} onToggle={(enabled) => void products.toggleAvailability(item.id, enabled)} pending={products.updatingId === item.id} t={t} />) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dashboardContent: { alignSelf: 'center', maxWidth: 980, width: '100%' },
  metricsGrid: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  metricCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flex: 1, minHeight: 70, padding: spacing.sm, ...shadows.card },
  metricValue: { ...typography.h2, color: colors.primaryDark, fontSize: 22, lineHeight: 27 },
  metricLabel: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  sectionTitle: { ...typography.h2, color: colors.text },
  quickActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  shortcutCell: { flexBasis: '46%', flexGrow: 1, minWidth: 140 },
  sectionHeader: { alignItems: 'flex-end', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between', marginTop: spacing.xl },
  sectionCopy: { flex: 1, minWidth: 0 },
  sectionSubtitle: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  sectionAction: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, minHeight: layout.minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.md },
  sectionActionText: { ...typography.caption, color: colors.primaryDark, fontWeight: '700' },
  tabsContent: { gap: spacing.sm, paddingVertical: spacing.md },
  tab: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { ...typography.caption, color: colors.text, fontWeight: '700' },
  tabCount: { ...typography.caption, color: colors.mutedText },
  tabTextActive: { color: colors.surface },
  orderCard: { alignItems: 'flex-start', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm, padding: spacing.md, ...shadows.card },
  orderThumbnail: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.md, height: 56, justifyContent: 'center', width: 56 },
  orderCopy: { flex: 1, minWidth: 0 },
  orderTopRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' },
  orderNumber: { ...typography.label, color: colors.text, flex: 1 },
  orderDate: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  orderLines: { ...typography.body, color: colors.text, marginTop: spacing.sm },
  orderMeta: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between', marginTop: spacing.sm },
  orderMetaText: { ...typography.caption, color: colors.mutedText },
  orderTotal: { ...typography.label, color: colors.primaryDark },
  viewAll: { alignItems: 'center', alignSelf: 'center', flexDirection: 'row', gap: spacing.xs, marginTop: spacing.md, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  viewAllText: { ...typography.label, color: colors.primaryDark },
  compactEmpty: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm, minHeight: 132, padding: spacing.md, ...shadows.card },
  compactEmptyIcon: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.pill, height: 44, justifyContent: 'center', width: 44 },
  compactEmptyCopy: { flex: 1, minWidth: 0 },
  compactEmptyTitle: { ...typography.label, color: colors.text },
  compactEmptyDescription: { ...typography.caption, color: colors.mutedText, marginTop: 3 },
  compactEmptyAction: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.xs },
  compactEmptyActionText: { ...typography.caption, color: colors.primaryDark, fontWeight: '700' },
  productPreview: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm, minHeight: 72, padding: spacing.sm, ...shadows.card },
  productHit: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: spacing.md, minWidth: 0 },
  productImage: { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, height: 56, width: 56 },
  productImageFallback: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.sm, height: 56, justifyContent: 'center', width: 56 },
  productCopy: { flex: 1, minWidth: 0 },
  productName: { ...typography.label, color: colors.text },
  productPrice: { ...typography.caption, color: colors.primaryDark, marginTop: 2 },
  productStatus: { ...typography.caption, color: colors.mutedText, marginTop: 2 },
  productTags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  productTag: { ...typography.caption, backgroundColor: colors.primarySoft, borderRadius: radius.pill, color: colors.primaryDark, overflow: 'hidden', paddingHorizontal: spacing.sm, paddingVertical: 2 },
  productTagOut: { backgroundColor: colors.dangerSoft, color: colors.danger },
  productError: { ...typography.caption, color: colors.danger, marginLeft: spacing.xs },
  pressed: { opacity: 0.78 },
});
