import { ActivityIndicator, StyleSheet, Switch, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/src/constants/theme';

export function ProductAvailabilitySwitch({ enabled, pending, toggleAllowed, onChange }: { enabled: boolean | null; pending?: boolean; toggleAllowed: boolean | null; onChange: (enabled: boolean) => void }) {
  const availabilityKnown = typeof enabled === 'boolean' && typeof toggleAllowed === 'boolean';
  const canToggle = availabilityKnown && toggleAllowed === true;
  return <View style={styles.wrap}>
    {pending ? <ActivityIndicator color={colors.primaryDark} size="small" /> : null}
    <Text style={styles.label}>{pending ? 'Updating…' : !availabilityKnown ? 'Status unavailable' : !canToggle ? 'Managed by platform' : enabled ? 'Active' : 'Disabled'}</Text>
    <Switch accessibilityLabel="Change product availability" disabled={pending || !canToggle} onValueChange={onChange} value={enabled === true} trackColor={{ false: colors.border, true: colors.primarySoft }} thumbColor={enabled === true ? colors.primary : colors.mutedText} />
  </View>;
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs }, label: { ...typography.caption, color: colors.mutedText } });
