import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';

export function ProductAvailabilitySwitch({ enabled, pending, onChange }: { enabled: boolean; pending?: boolean; onChange: (enabled: boolean) => void }) {
  const { t } = useI18n();
  return <View style={styles.wrap}>
    {pending ? <ActivityIndicator color={colors.primaryDark} size="small" /> : null}
    <Text style={styles.label}>{enabled ? t('account.inStock') : t('account.statusDraft')}</Text>
    <Switch accessibilityLabel={t('account.vendorProducts')} disabled={pending} onValueChange={onChange} value={enabled} trackColor={{ false: colors.border, true: colors.primarySoft }} thumbColor={enabled ? colors.primary : colors.mutedText} />
  </View>;
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs }, label: { ...typography.caption, color: colors.mutedText } });
