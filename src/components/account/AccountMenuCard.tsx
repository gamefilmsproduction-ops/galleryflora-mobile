import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ComponentProps } from 'react';

import { colors, radius, spacing, typography } from '@/src/constants/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

type AccountMenuCardProps = {
  description: string;
  disabled?: boolean;
  icon: IconName;
  onPress?: () => void;
  title: string;
};

export function AccountMenuCard({ description, disabled = false, icon, onPress, title }: AccountMenuCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.card, disabled && styles.disabled, pressed && styles.pressed]}>
      <View style={styles.iconWrap}><Ionicons color={disabled ? colors.mutedText : colors.primaryDark} name={icon} size={21} /></View>
      <View style={styles.copy}><Text style={styles.title}>{title}</Text><Text style={styles.description}>{description}</Text></View>
      <Ionicons color={disabled ? colors.border : colors.primaryDark} name={disabled ? 'lock-closed-outline' : 'chevron-forward'} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.md, minHeight: 72, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  iconWrap: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.md, height: 40, justifyContent: 'center', width: 40 },
  copy: { flex: 1, minWidth: 0 },
  title: { ...typography.label, color: colors.text },
  description: { ...typography.caption, color: colors.mutedText, marginTop: 3 },
  disabled: { opacity: 0.62 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
});
