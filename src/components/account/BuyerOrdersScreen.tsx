import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { EmptyState } from '@/src/components/EmptyState';
import { OrderChatAction } from '@/src/components/account/OrderChatAction';
import { colors, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useBuyerOrders } from '@/src/hooks/useBuyerAccount';
import { useI18n } from '@/src/i18n';

function formatDate(value: string | null) { if (!value) return 'Date unavailable'; const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); }

export function BuyerOrdersScreen() {
  const { t } = useI18n();
  const { error, hasMore, items, loadMore, refresh, status } = useBuyerOrders();
  return (
    <AccountRouteShell descriptionKey="account.ordersDescription" requiredRole="buyer" titleKey="account.buyerOrders">
      {status === 'loading' ? <ActivityIndicator color={colors.primaryDark} style={styles.loader} /> : null}
      {status === 'error' ? <EmptyState actionLabel={t('common.retry')} description={error?.status === 403 ? t('account.accessDeniedDescription') : t('common.apiUnavailable')} icon="alert-circle-outline" onAction={refresh} title={t('common.connectionProblem')} /> : null}
      {status === 'empty' ? <EmptyState description={t('account.ordersEmpty')} icon="receipt-outline" title={t('common.noResults')} /> : null}
      {items.map((item) => <View key={item.id} style={styles.card}>
        <Pressable accessibilityRole="button" onPress={() => router.push(`/account/orders/${item.id}` as never)} style={({ pressed }) => [styles.cardContent, pressed && styles.pressed]}>
          <View style={styles.header}><Text style={styles.number}>#{item.number}</Text><Text style={styles.status}>{item.statusLabel}</Text></View>
          <Text style={styles.date}>{t('account.orderDate')} · {formatDate(item.date)}</Text>
          <Text numberOfLines={2} style={styles.items}>{item.items.map((line) => `${line.name} ×${line.quantity}`).join(', ') || t('account.orderItems')}</Text>
          <Text style={styles.total}>{t('account.orderTotal')}: {item.total || '—'} {item.currency}</Text>
        </Pressable>
        <OrderChatAction audience="seller" orderId={item.id} orderNumber={item.number} />
      </View>)}
      {hasMore ? <Pressable accessibilityRole="button" onPress={() => void loadMore()} style={styles.loadMore}><Text style={styles.loadMoreText}>{t('catalog.loadMore')}</Text></Pressable> : null}
    </AccountRouteShell>
  );
}

const styles = StyleSheet.create({ loader: { marginVertical: spacing.xl }, card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.sm, padding: spacing.md, ...shadows.card }, cardContent: { width: '100%' }, header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, number: { ...typography.label, color: colors.text }, status: { ...typography.caption, color: colors.primaryDark, backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 }, date: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs }, items: { ...typography.body, color: colors.text, marginTop: spacing.sm }, total: { ...typography.label, color: colors.primaryDark, marginTop: spacing.sm }, loadMore: { alignSelf: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, marginTop: spacing.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm }, loadMoreText: { ...typography.label, color: colors.surface }, pressed: { opacity: 0.78 } });
