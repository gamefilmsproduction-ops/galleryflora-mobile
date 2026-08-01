import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/src/constants/theme';
import { useI18n, type TranslationKey } from '@/src/i18n';

type IconName = ComponentProps<typeof Ionicons>['name'];

const advantages: { titleKey: TranslationKey; descriptionKey: TranslationKey; icon: IconName }[] = [
  { titleKey: 'home.verifiedSuppliers', descriptionKey: 'home.trustedGrowers', icon: 'shield-checkmark-outline' },
  { titleKey: 'home.wholesalePricing', descriptionKey: 'home.transparentOffers', icon: 'pricetag-outline' },
  { titleKey: 'home.internationalDelivery', descriptionKey: 'home.temperatureLogistics', icon: 'airplane-outline' },
  { titleKey: 'home.secureTransactions', descriptionKey: 'home.protectedOrders', icon: 'lock-closed-outline' },
];

export function AdvantageGrid() {
  const { t } = useI18n();
  return (
    <View style={styles.grid}>
      {advantages.map((item) => (
        <View key={item.titleKey} style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons color={colors.primaryDark} name={item.icon} size={22} />
          </View>
          <View style={styles.copy}>
            <Text style={styles.title}>{t(item.titleKey)}</Text>
            <Text style={styles.description}>{t(item.descriptionKey)}</Text>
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
