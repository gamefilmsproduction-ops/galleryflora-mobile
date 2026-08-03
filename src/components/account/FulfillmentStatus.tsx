import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/src/constants/theme';

type FulfillmentStatusProps = {
  status: string;
};

type StatusTone = {
  backgroundColor: string;
  color: string;
  label: string;
};

const statusTones: Record<string, StatusTone> = {
  accepted: { backgroundColor: colors.primarySoft, color: colors.primaryDark, label: 'Accepted' },
  cancelled: { backgroundColor: colors.dangerSoft, color: colors.danger, label: 'Cancelled' },
  canceled: { backgroundColor: colors.dangerSoft, color: colors.danger, label: 'Cancelled' },
  completed: { backgroundColor: colors.primarySoft, color: colors.primaryDark, label: 'Completed' },
  handed_to_delivery: { backgroundColor: colors.primarySoft, color: colors.primaryDark, label: 'Handed to delivery' },
  new: { backgroundColor: colors.accentSoft, color: colors.accent, label: 'New' },
  pending: { backgroundColor: colors.accentSoft, color: colors.accent, label: 'New' },
  preparing: { backgroundColor: colors.primarySoft, color: colors.primaryDark, label: 'Preparing' },
  processing: { backgroundColor: colors.primarySoft, color: colors.primaryDark, label: 'Processing' },
  ready: { backgroundColor: colors.primarySoft, color: colors.primaryDark, label: 'Ready' },
  ready_for_dispatch: { backgroundColor: colors.primarySoft, color: colors.primaryDark, label: 'Ready' },
};

function normalizeStatus(value: string) {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

export function FulfillmentStatus({ status }: FulfillmentStatusProps) {
  const tone = statusTones[normalizeStatus(status)] ?? {
    backgroundColor: colors.surfaceMuted,
    color: colors.mutedText,
    label: 'Status unavailable',
  };

  return (
    <View style={[styles.badge, { backgroundColor: tone.backgroundColor }]}>
      <View style={[styles.dot, { backgroundColor: tone.color }]} />
      <Text numberOfLines={1} style={[styles.label, { color: tone.color }]}>{tone.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', borderRadius: radius.pill, flexDirection: 'row', gap: spacing.xs, maxWidth: 170, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  dot: { borderRadius: radius.pill, height: 6, width: 6 },
  label: { ...typography.caption, fontWeight: '700' },
});
