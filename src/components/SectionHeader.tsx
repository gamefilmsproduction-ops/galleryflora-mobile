import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, layout, spacing, typography } from '@/src/constants/theme';

type SectionHeaderProps = {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionVariant?: 'link' | 'outline';
  onAction?: () => void;
  accessory?: ReactNode;
};

export function SectionHeader({ accessory, actionLabel, actionVariant = 'link', onAction, subtitle, title }: SectionHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      <View style={styles.actions}>
        {accessory}
        {actionLabel && onAction ? (
          <Pressable
            accessibilityRole="button"
            onPress={onAction}
            style={({ pressed }) => [styles.action, actionVariant === 'outline' && styles.actionOutline, pressed && styles.pressed]}>
            <Text style={styles.actionText}>{actionLabel}</Text>
            <Ionicons color={colors.primaryDark} name="arrow-forward" size={17} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  copy: { flex: 1 },
  actions: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'flex-end' },
  title: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  action: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
    minHeight: layout.minTouchTarget,
  },
  actionText: { ...typography.label, color: colors.primaryDark },
  actionOutline: {
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: 0.64 },
});
