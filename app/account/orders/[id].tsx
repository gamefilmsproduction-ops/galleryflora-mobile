import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useEffect, useState } from 'react';

import { getBuyerOrder, BuyerApiError, type BuyerOrderSummary } from '@/src/api/account';
import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { EmptyState } from '@/src/components/EmptyState';
import { OrderChatAction } from '@/src/components/account/OrderChatAction';
import { colors, radius, spacing, typography } from '@/src/constants/theme';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n } from '@/src/i18n';

export default function BuyerOrderDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const { t } = useI18n();
  const [order, setOrder] = useState<BuyerOrderSummary | null>(null);
  const [error, setError] = useState<BuyerApiError | null>(null);
  useEffect(() => { const orderId = Number(id); if (!token || !Number.isInteger(orderId) || orderId < 1) { queueMicrotask(() => setError(new BuyerApiError(404))); return; } void getBuyerOrder(token, orderId).then(setOrder).catch((cause: unknown) => setError(cause instanceof BuyerApiError ? cause : new BuyerApiError())); }, [id, token]);
  return <AccountRouteShell descriptionKey="account.buyerOrderDetails" requiredRole="buyer" titleKey="account.buyerOrderDetails">
    <Pressable accessibilityLabel={t('account.back')} accessibilityRole="button" onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹ {t('account.back')}</Text></Pressable>
    {!order && !error ? <ActivityIndicator color={colors.primaryDark} style={styles.loader} /> : null}
    {error ? <EmptyState actionLabel={t('account.back')} description={error.status === 404 ? t('account.orderUnavailable') : t('common.apiUnavailable')} icon="receipt-outline" onAction={() => router.back()} title={t('common.noResults')} /> : null}
    {order ? <View style={styles.card}><View style={styles.header}><Text style={styles.number}>#{order.number}</Text><Text style={styles.status}>{order.statusLabel}</Text></View><Text style={styles.date}>{t('account.orderDate')} · {order.date ? new Date(order.date).toLocaleDateString() : t('account.dateUnknown')}</Text>{order.items.map((item) => <View key={item.id} style={styles.line}><Text numberOfLines={2} style={styles.lineName}>{item.name}</Text><Text style={styles.lineQty}>×{item.quantity}</Text></View>)}<Text style={styles.total}>{t('account.orderTotal')}: {order.total || '—'} {order.currency}</Text>{order.shippingMethod ? <Text style={styles.meta}>{t('account.orderShipping')}: {order.shippingMethod}</Text> : null}{order.paymentMethod ? <Text style={styles.meta}>{t('account.orderPayment')}: {order.paymentMethod}</Text> : null}{order.shipping ? <AddressSummary label={t('account.shippingAddress')} address={order.shipping} /> : null}{order.billing ? <AddressSummary label={t('account.billingAddress')} address={order.billing} /> : null}<OrderChatAction audience="seller" orderId={order.id} orderNumber={order.number} /></View> : null}
  </AccountRouteShell>;
}

function AddressSummary({ label, address }: { label: string; address: Record<string, string> }) {
  const value = [address.first_name, address.last_name, address.address_1, address.city, address.state, address.postcode, address.country].filter(Boolean).join(', ');
  return value ? <View style={styles.address}><Text style={styles.meta}>{label}</Text><Text style={styles.addressText}>{value}</Text></View> : null;
}

const styles = StyleSheet.create({ back: { alignSelf: 'flex-start', marginTop: spacing.sm, paddingVertical: spacing.xs }, backText: { ...typography.label, color: colors.primaryDark }, loader: { marginVertical: spacing.xl }, card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.md, padding: spacing.md }, header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, number: { ...typography.h2, color: colors.text }, status: { ...typography.caption, color: colors.primaryDark, backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 }, date: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs }, line: { borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between', paddingVertical: spacing.sm }, lineName: { ...typography.body, color: colors.text, flex: 1 }, lineQty: { ...typography.label, color: colors.mutedText }, total: { ...typography.h2, color: colors.primaryDark, marginTop: spacing.md }, meta: { ...typography.caption, color: colors.mutedText, marginTop: spacing.sm }, address: { borderTopColor: colors.border, borderTopWidth: 1, marginTop: spacing.md, paddingTop: spacing.sm }, addressText: { ...typography.body, color: colors.text, marginTop: spacing.xs } });
