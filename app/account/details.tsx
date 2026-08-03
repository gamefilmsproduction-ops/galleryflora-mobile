import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useEffect, useState } from 'react';

import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { EmptyState } from '@/src/components/EmptyState';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useBuyerProfile } from '@/src/hooks/useBuyerAccount';
import { useI18n } from '@/src/i18n';

export default function AccountDetailsScreen() {
  const { t } = useI18n();
  const { error, loading, profile, reload, save, savePassword } = useBuyerProfile();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (profile) { queueMicrotask(() => { setFirstName(profile.firstName); setLastName(profile.lastName); setDisplayName(profile.displayName); }); } }, [profile]);
  const saveDetails = async () => { if ([firstName, lastName, displayName].some((value) => value.length > 100)) { setMessage(t('account.detailsValidation')); return; } setSaving(true); setMessage(''); try { await save({ firstName, lastName, displayName }); setMessage(t('account.detailsSaved')); } catch { setMessage(t('common.error')); } finally { setSaving(false); } };
  const changePassword = async () => { if (newPassword.length < 8 || newPassword !== confirmPassword || !currentPassword) { setMessage(t('account.passwordValidation')); return; } setSaving(true); setMessage(''); try { await savePassword({ currentPassword, newPassword, confirmPassword }); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setMessage(t('account.passwordSaved')); } catch { setMessage(t('common.error')); } finally { setSaving(false); } };
  return <AccountRouteShell descriptionKey="account.detailsDescription" requiredRole="buyer" titleKey="account.detailsTitle">
    {loading && !profile ? <ActivityIndicator color={colors.primaryDark} style={styles.loader} /> : null}
    {error && !profile ? <EmptyState actionLabel={t('common.retry')} description={t('common.apiUnavailable')} icon="alert-circle-outline" onAction={reload} title={t('common.connectionProblem')} /> : null}
    {profile ? <><View style={styles.card}><Text style={styles.cardTitle}>{t('account.detailsTitle')}</Text><Field label={t('account.firstName')} value={firstName} onChange={setFirstName} /><Field label={t('account.lastName')} value={lastName} onChange={setLastName} /><Field label={t('account.displayName')} value={displayName} onChange={setDisplayName} /><Text style={styles.readOnly}>{profile.email}</Text><Text style={styles.hint}>{t('account.emailReadOnly')}</Text><Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveDetails()} style={[styles.save, saving && styles.disabled]}><Text style={styles.saveText}>{t('account.saveDetails')}</Text></Pressable></View><View style={styles.card}><Text style={styles.cardTitle}>{t('account.passwordTitle')}</Text><Field label={t('account.currentPassword')} secure value={currentPassword} onChange={setCurrentPassword} /><Field label={t('account.newPassword')} secure value={newPassword} onChange={setNewPassword} /><Field label={t('account.confirmPassword')} secure value={confirmPassword} onChange={setConfirmPassword} /><Pressable accessibilityRole="button" disabled={saving} onPress={() => void changePassword()} style={[styles.save, saving && styles.disabled]}><Text style={styles.saveText}>{t('account.changePassword')}</Text></Pressable></View>{message ? <Text style={styles.message}>{message}</Text> : null}</> : null}
  </AccountRouteShell>;
}

function Field({ label, value, onChange, secure = false }: { label: string; value: string; onChange: (value: string) => void; secure?: boolean }) { return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput autoCapitalize="words" secureTextEntry={secure} style={styles.input} value={value} onChangeText={onChange} /></View>; }

const styles = StyleSheet.create({ loader: { marginVertical: spacing.xl }, card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.md, padding: spacing.md }, cardTitle: { ...typography.h2, color: colors.text, fontSize: 18 }, field: { marginTop: spacing.sm }, label: { ...typography.caption, color: colors.mutedText }, input: { ...typography.body, backgroundColor: colors.background, borderColor: colors.border, borderRadius: radius.sm, borderWidth: 1, color: colors.text, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.sm }, readOnly: { ...typography.body, color: colors.text, marginTop: spacing.md }, hint: { ...typography.caption, color: colors.mutedText, marginTop: 2 }, save: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, justifyContent: 'center', marginTop: spacing.md, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.lg }, saveText: { ...typography.label, color: colors.surface }, disabled: { opacity: 0.6 }, message: { ...typography.caption, color: colors.primaryDark, marginTop: spacing.sm, textAlign: 'center' } });
