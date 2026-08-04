import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';

import type { VendorApiError, VendorOrderSummary, VendorTransitionAction } from '@/src/api/vendor';
import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { BuyerOrdersScreen } from '@/src/components/account/BuyerOrdersScreen';
import { FulfillmentStatus } from '@/src/components/account/FulfillmentStatus';
import { OrderChatAction } from '@/src/components/account/OrderChatAction';
import { EmptyState } from '@/src/components/EmptyState';
import { colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useVendorOrders } from '@/src/hooks/useVendorOrders';
import { useI18n } from '@/src/i18n';
import { useAuth } from '@/src/context/AuthContext';

const ACTION_LABELS: Record<VendorTransitionAction, string> = {
  accept: 'Accept order',
  hand_to_delivery: 'Hand to delivery',
  mark_ready: 'Mark ready',
  start_preparing: 'Start preparing',
};

function errorLabel(error: VendorApiError | null, t: ReturnType<typeof useI18n>['t']) {
  if (!error || error.code === 'unauthorized' || error.code === 'forbidden') return t('account.vendorUnauthorized');
  if (error.code === 'unavailable') return t('account.vendorUnavailable');
  return t('account.vendorInvalid');
}

function transitionErrorLabel(error: VendorApiError, t: ReturnType<typeof useI18n>['t']) {
  if (error.status === 409) return 'Order status changed. Refreshing…';
  if (error.status === 404) return 'This order is no longer available.';
  return errorLabel(error, t);
}

function formatDate(value: string | null, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatMoney(value: string | null, currency: string | null) {
  if (!value || !currency) return null;
  const amount = Number(value.replace(',', '.'));
  const code = currency.trim().toUpperCase();
  return Number.isFinite(amount) && code ? `${amount.toFixed(2)} ${code}` : null;
}

type VendorOrderRowProps = {
  error?: VendorApiError;
  item: VendorOrderSummary;
  onAction: (item: VendorOrderSummary) => void;
  pending: boolean;
  t: ReturnType<typeof useI18n>['t'];
};

function VendorOrderRow({ error, item, onAction, pending, t }: VendorOrderRowProps) {
  const lineSummary = item.lineItems.map((line) => `${line.name} ×${line.quantity}`).join(', ');
  const money = formatMoney(item.total, item.currency);
  const orderLabel = item.number.startsWith('#') ? `Order ${item.number}` : `Order #${item.number}`;
  return (
    <View style={styles.card}>
      <View style={styles.rowHeader}>
        <Text numberOfLines={1} style={styles.number}>{orderLabel}</Text>
        <FulfillmentStatus status={item.status} />
      </View>
      <Text style={styles.date}>{formatDate(item.date, t('account.dateUnknown'))}</Text>
      {lineSummary ? <Text numberOfLines={3} style={styles.lines}>{lineSummary}</Text> : null}
      {money ? <Text style={styles.total}>{money}</Text> : null}
      {item.allowedNextAction ? (
        <Pressable
          accessibilityLabel={ACTION_LABELS[item.allowedNextAction]}
          accessibilityRole="button"
          disabled={pending}
          onPress={() => onAction(item)}
          style={({ pressed }) => [styles.action, pending && styles.actionPending, pressed && !pending && styles.pressed]}>
          <Text style={styles.actionText}>{pending ? 'Updating…' : ACTION_LABELS[item.allowedNextAction]}</Text>
        </Pressable>
      ) : null}
      <OrderChatAction audience="buyer" orderId={item.id} orderNumber={item.number} />
      {error ? <Text style={styles.rowError}>{transitionErrorLabel(error, t)}</Text> : null}
    </View>
  );
}

type Confirmation = { action: VendorTransitionAction; id: number; number: string };

export function VendorOrdersScreen() {
  const { t } = useI18n();
  const { error, hasMore, isLoadingMore, items, loadMore, refresh, rowErrors, status, transitionOrder, updatingId } = useVendorOrders();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const requestAction = (item: VendorOrderSummary) => {
    const action = item.allowedNextAction;
    if (!action) return;
    if (action === 'hand_to_delivery') {
      setConfirmation({ action, id: item.id, number: item.number });
      return;
    }
    void transitionOrder(item.id, action);
  };

  const confirmAction = () => {
    if (!confirmation) return;
    const next = confirmation;
    setConfirmation(null);
    void transitionOrder(next.id, next.action);
  };

  return (
    <AccountRouteShell descriptionKey="account.ordersReadOnlyDescription" hideDescription requiredRole="vendor" titleKey="account.menu.orders" workspaceTab="orders">
      <Text style={styles.description}>Manage and track your wholesale orders.</Text>
      {status === 'loading' ? <Text style={styles.loading}>Loading orders…</Text> : null}
      {status === 'error' || status === 'unauthorized' ? <EmptyState actionLabel={t('common.retry')} description={errorLabel(error, t)} icon="lock-closed-outline" onAction={refresh} title={t('common.connectionProblem')} /> : null}
      {status === 'empty' ? <EmptyState description={t('account.ordersEmpty')} icon="receipt-outline" title={t('common.noResults')} /> : null}
      {items.map((item) => <VendorOrderRow error={rowErrors[item.id]} item={item} key={item.id} onAction={requestAction} pending={updatingId === item.id} t={t} />)}
      {hasMore ? <Pressable accessibilityRole="button" disabled={isLoadingMore} onPress={() => void loadMore()} style={styles.loadMore}><Text style={styles.loadMoreText}>{isLoadingMore ? t('catalog.loadingMore') : t('catalog.loadMore')}</Text></Pressable> : null}
      <Modal animationType="fade" onRequestClose={() => setConfirmation(null)} transparent visible={!!confirmation}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Hand to delivery</Text>
            <Text style={styles.modalCopy}>Mark order {confirmation?.number ?? ''} as handed to delivery? This action cannot be reversed in the seller interface.</Text>
            <View style={styles.modalActions}>
              <Pressable accessibilityRole="button" onPress={() => setConfirmation(null)} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={confirmAction} style={styles.confirmButton}><Text style={styles.confirmText}>Confirm</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </AccountRouteShell>
  );
}

function isVendor(user: ReturnType<typeof useAuth>['user']) {
  return !!user && (user.accountType === 'vendor' || user.isVendor || user.roles.some((role) => ['seller', 'vendor'].includes(role.toLowerCase())));
}

export default function AccountOrdersScreen() {
  const { user } = useAuth();
  return user && isVendor(user) ? <VendorOrdersScreen /> : <BuyerOrdersScreen />;
}

const styles = StyleSheet.create({
  description: { ...typography.body, color: colors.mutedText, marginTop: spacing.xs },
  loading: { ...typography.body, color: colors.mutedText, paddingVertical: spacing.xl, textAlign: 'center' },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.sm, padding: spacing.md, ...shadows.card },
  rowHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' },
  number: { ...typography.label, color: colors.text, flex: 1 },
  date: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  lines: { ...typography.body, color: colors.text, marginTop: spacing.sm },
  total: { ...typography.label, color: colors.primaryDark, marginTop: spacing.sm },
  action: { alignItems: 'center', alignSelf: 'flex-start', backgroundColor: colors.primary, borderRadius: radius.pill, justifyContent: 'center', marginTop: spacing.md, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.lg },
  actionPending: { opacity: 0.6 },
  actionText: { ...typography.label, color: colors.surface },
  rowError: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
  loadMore: { alignItems: 'center', alignSelf: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, marginTop: spacing.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  loadMoreText: { ...typography.label, color: colors.surface },
  modalBackdrop: { alignItems: 'center', backgroundColor: 'rgba(17, 32, 24, 0.35)', flex: 1, justifyContent: 'center', padding: spacing.lg },
  modalCard: { backgroundColor: colors.surface, borderRadius: radius.lg, maxWidth: 420, padding: spacing.lg, width: '100%', ...shadows.card },
  modalTitle: { ...typography.h2, color: colors.text },
  modalCopy: { ...typography.body, color: colors.mutedText, marginTop: spacing.sm },
  modalActions: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end', marginTop: spacing.lg },
  cancelButton: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  cancelText: { ...typography.label, color: colors.text },
  confirmButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, justifyContent: 'center', minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  confirmText: { ...typography.label, color: colors.surface },
  pressed: { opacity: 0.78 },
});
