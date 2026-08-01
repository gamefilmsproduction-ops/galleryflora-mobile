import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { EmptyState } from '@/src/components/EmptyState';
import { colors, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';
import { useVendorOrders } from '@/src/hooks/useVendorOrders';
import type { VendorApiError, VendorOrderSummary } from '@/src/api/vendor';

function errorLabel(error: VendorApiError | null, t: ReturnType<typeof useI18n>['t']) {
  if (!error || error.code === 'unauthorized' || error.code === 'forbidden') return t('account.vendorUnauthorized');
  if (error.code === 'unavailable') return t('account.vendorUnavailable');
  return t('account.vendorInvalid');
}

function statusLabel(status: string, t: ReturnType<typeof useI18n>['t']) {
  const normalized = status.toLowerCase();
  if (normalized === 'processing') return t('account.statusProcessing');
  if (normalized === 'completed') return t('account.statusCompleted');
  if (normalized === 'cancelled' || normalized === 'canceled') return t('account.statusCancelled');
  return t('account.statusUnknown');
}

function VendorOrderRow({ item, t }: { item: VendorOrderSummary; t: ReturnType<typeof useI18n>['t'] }) {
  const lineSummary = item.lineItems.map((line) => `${line.name} ×${line.quantity}`).join(', ');
  return (
    <View style={styles.card}>
      <View style={styles.rowHeader}><Text style={styles.number}>{item.number}</Text><Text style={styles.status}>{statusLabel(item.status, t)}</Text></View>
      <Text style={styles.date}>{item.date ? new Date(item.date).toLocaleDateString() : t('account.dateUnknown')}</Text>
      {lineSummary ? <Text numberOfLines={2} style={styles.lines}>{lineSummary}</Text> : null}
      {item.total ? <Text style={styles.total}>{item.total}{item.currency ? ` ${item.currency}` : ''}</Text> : null}
    </View>
  );
}

export default function AccountOrdersScreen() {
  const { t } = useI18n();
  const { error, hasMore, isLoadingMore, items, loadMore, refresh, status } = useVendorOrders();
  return (
    <AccountRouteShell descriptionKey="account.ordersReadOnlyDescription" requiredRole="vendor" titleKey="account.menu.orders">
      <View style={styles.toolbar}>
        <Text style={styles.readOnly}>{t('account.readOnly')}</Text>
        <Pressable accessibilityRole="button" onPress={refresh} style={styles.refresh}><Text style={styles.refreshText}>{t('common.retry')}</Text></Pressable>
      </View>
      {status === 'loading' ? <ActivityIndicator color={colors.primaryDark} style={styles.loader} /> : null}
      {status === 'error' || status === 'unauthorized' ? <EmptyState actionLabel={t('common.retry')} description={errorLabel(error, t)} icon="lock-closed-outline" onAction={refresh} title={t('common.connectionProblem')} /> : null}
      {status === 'empty' ? <EmptyState description={t('account.ordersEmpty')} icon="receipt-outline" title={t('common.noResults')} /> : null}
      {items.map((item, index) => <VendorOrderRow item={item} key={`${item.id}-${index}`} t={t} />)}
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
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, marginTop: spacing.sm, padding: spacing.md, ...shadows.card },
  rowHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  number: { ...typography.label, color: colors.text },
  status: { ...typography.caption, backgroundColor: colors.primarySoft, borderRadius: radius.pill, color: colors.primaryDark, overflow: 'hidden', paddingHorizontal: spacing.sm, paddingVertical: 2 },
  date: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  lines: { ...typography.body, color: colors.text, marginTop: spacing.sm },
  total: { ...typography.label, color: colors.primaryDark, marginTop: spacing.sm },
  loadMore: { alignItems: 'center', alignSelf: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, marginTop: spacing.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  loadMoreText: { ...typography.label, color: colors.surface },
});
