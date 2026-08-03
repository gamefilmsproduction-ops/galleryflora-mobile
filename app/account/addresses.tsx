import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useEffect, useState } from 'react';

import type { BuyerAddress } from '@/src/api/account';
import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { EmptyState } from '@/src/components/EmptyState';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useBuyerAddresses } from '@/src/hooks/useBuyerAccount';
import { useI18n } from '@/src/i18n';

const FIELDS = ['first_name', 'last_name', 'address_1', 'city', 'state', 'postcode', 'country', 'phone'] as const;
type AddressField = typeof FIELDS[number];

function AddressGroup({ title, value, onChange }: { title: string; value: BuyerAddress; onChange: (field: AddressField, value: string) => void }) {
  return <View style={styles.group}><Text style={styles.groupTitle}>{title}</Text>{FIELDS.map((field) => <View key={field} style={styles.field}><Text style={styles.label}>{field.replace('_', ' ')}</Text><TextInput autoCapitalize="words" style={styles.input} value={value[field] ?? ''} onChangeText={(next) => onChange(field, next)} /></View>)}</View>;
}

export default function AccountAddressesScreen() {
  const { t } = useI18n();
  const { addresses, error, loading, reload, save } = useBuyerAddresses();
  const [form, setForm] = useState<{ billing: BuyerAddress; shipping: BuyerAddress }>({ billing: {}, shipping: {} });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => { if (addresses) { queueMicrotask(() => setForm(addresses)); } }, [addresses]);
  const update = (group: 'billing' | 'shipping', field: AddressField, value: string) => setForm((current) => ({ ...current, [group]: { ...current[group], [field]: value } }));
  const submit = async () => {
    const countryValues = [form.billing.country, form.shipping.country].filter(Boolean);
    if (countryValues.some((country) => country.length !== 2) || Object.values(form.billing).some((value) => value.length > 200) || Object.values(form.shipping).some((value) => value.length > 200)) {
      setMessage(t('account.addressValidation'));
      return;
    }
    setSaving(true); setMessage(''); try { await save(form); setMessage(t('account.addressSaved')); } catch { setMessage(t('common.error')); } finally { setSaving(false); }
  };
  return <AccountRouteShell descriptionKey="account.addressesDescription" requiredRole="buyer" titleKey="account.addressesTitle">
    {loading && !addresses ? <ActivityIndicator color={colors.primaryDark} style={styles.loader} /> : null}
    {error && !addresses ? <EmptyState actionLabel={t('common.retry')} description={t('common.apiUnavailable')} icon="alert-circle-outline" onAction={reload} title={t('common.connectionProblem')} /> : null}
    {addresses ? <><AddressGroup title={t('account.billingAddress')} value={form.billing} onChange={(field, value) => update('billing', field, value)} /><AddressGroup title={t('account.shippingAddress')} value={form.shipping} onChange={(field, value) => update('shipping', field, value)} /><Pressable accessibilityRole="button" disabled={saving} onPress={() => void submit()} style={[styles.save, saving && styles.disabled]}><Text style={styles.saveText}>{saving ? t('catalog.loadingMore') : t('account.saveAddresses')}</Text></Pressable>{message ? <Text style={styles.message}>{message}</Text> : null}</> : null}
  </AccountRouteShell>;
}

const styles = StyleSheet.create({ loader: { marginVertical: spacing.xl }, group: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.md, padding: spacing.md }, groupTitle: { ...typography.h2, color: colors.text, fontSize: 18 }, field: { marginTop: spacing.sm }, label: { ...typography.caption, color: colors.mutedText, textTransform: 'capitalize' }, input: { ...typography.body, backgroundColor: colors.background, borderColor: colors.border, borderRadius: radius.sm, borderWidth: 1, color: colors.text, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.sm }, save: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, marginTop: spacing.lg, minHeight: layout.minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.lg }, saveText: { ...typography.label, color: colors.surface }, message: { ...typography.caption, color: colors.primaryDark, marginTop: spacing.sm, textAlign: 'center' }, disabled: { opacity: 0.6 } });
