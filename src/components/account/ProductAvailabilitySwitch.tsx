import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/src/constants/theme';

export function ProductAvailabilitySwitch({ accessibilityLabel, enabled, pending, toggleAllowed, onChange }: { accessibilityLabel?: string; enabled: boolean | null; pending?: boolean; toggleAllowed: boolean | null; onChange: (enabled: boolean) => void }) {
  const availabilityKnown = typeof enabled === 'boolean' && typeof toggleAllowed === 'boolean';
  const canToggle = availabilityKnown && toggleAllowed === true;
  return <View style={styles.wrap}>
    {pending ? <ActivityIndicator color={colors.primaryDark} size="small" /> : null}
    {pending || !availabilityKnown || !canToggle ? <Text style={styles.label}>{pending ? 'Updating\u2026' : !availabilityKnown ? 'Status unavailable' : 'Managed by platform'}</Text> : null}
    <Switch accessibilityLabel={accessibilityLabel ?? 'Change product availability'} disabled={pending || !canToggle} onValueChange={onChange} value={enabled === true} trackColor={{ false: colors.border, true: colors.primarySoft }} thumbColor={enabled === true ? colors.primary : colors.mutedText} />
  </View>;
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs }, label: { ...typography.caption, color: colors.mutedText } });
