import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/src/constants/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const advantages: { title: string; description: string; icon: IconName }[] = [
  { title: 'Verified suppliers', description: 'Trusted growers and exporters', icon: 'shield-checkmark-outline' },
  { title: 'Wholesale pricing', description: 'Transparent B2B offers', icon: 'pricetag-outline' },
  { title: 'International delivery', description: 'Temperature-aware logistics', icon: 'airplane-outline' },
  { title: 'Secure transactions', description: 'Protected order process', icon: 'lock-closed-outline' },
];

export function AdvantageGrid() {
  return (
    <View style={styles.grid}>
      {advantages.map((item) => (
        <View key={item.title} style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons color={colors.primaryDark} name={item.icon} size={22} />
          </View>
          <View style={styles.copy}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexBasis: 220,
    flexDirection: 'row',
    flexGrow: 1,
    gap: spacing.md,
    minHeight: 88,
    padding: spacing.md,
  },
  iconWrap: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  copy: { flex: 1 },
  title: { ...typography.label, color: colors.text },
  description: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
});
