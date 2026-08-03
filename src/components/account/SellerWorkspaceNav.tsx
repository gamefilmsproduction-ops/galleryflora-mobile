import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, shadows, spacing, typography } from '@/src/constants/theme';
import { useI18n, type TranslationKey } from '@/src/i18n';

export type SellerWorkspaceTab = 'dashboard' | 'products' | 'orders' | 'store' | 'more';

const ITEMS: { key: SellerWorkspaceTab; icon: keyof typeof Ionicons.glyphMap; labelKey?: TranslationKey; visibleLabel?: string; accessibilityLabel: string; route: string }[] = [
  { key: 'dashboard', icon: 'grid-outline', visibleLabel: 'Panel', accessibilityLabel: 'Seller dashboard', route: '/account' },
  { key: 'products', icon: 'cube-outline', labelKey: 'account.menu.products', accessibilityLabel: 'Vendor products', route: '/account/products' },
  { key: 'orders', icon: 'receipt-outline', labelKey: 'account.menu.orders', accessibilityLabel: 'Vendor orders', route: '/account/orders' },
  { key: 'store', icon: 'storefront-outline', visibleLabel: 'Store', accessibilityLabel: 'Store profile', route: '/account/store' },
  { key: 'more', icon: 'ellipsis-horizontal-circle-outline', visibleLabel: 'More', accessibilityLabel: 'More seller options', route: '/account/settings' },
];

export function SellerWorkspaceNav({ active }: { active: SellerWorkspaceTab }) {
  const { bottom } = useSafeAreaInsets();
  const { t } = useI18n();
  return <View style={[styles.bar, { paddingBottom: Math.max(bottom, spacing.xs) }]}>{ITEMS.map((item) => {
    const selected = item.key === active;
    return <Pressable accessibilityLabel={item.accessibilityLabel} accessibilityRole="tab" accessibilityState={{ selected }} key={item.key} onPress={() => router.replace(item.route as never)} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <Ionicons color={selected ? colors.primaryDark : colors.mutedText} name={item.icon} size={20} />
      <Text numberOfLines={1} style={[styles.label, selected && styles.selectedLabel]}>{item.visibleLabel ?? (item.labelKey ? t(item.labelKey) : '')}</Text>
    </Pressable>;
  })}</View>;
}

const styles = StyleSheet.create({
  bar: { alignItems: 'flex-start', backgroundColor: colors.surface, borderColor: colors.border, borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: spacing.xs, paddingTop: spacing.xs, ...shadows.card },
  item: { alignItems: 'center', flex: 1, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.xs },
  label: { ...typography.caption, color: colors.mutedText, fontSize: 11, marginTop: 2 },
  selectedLabel: { color: colors.primaryDark, fontWeight: '700' },
  pressed: { opacity: 0.72 },
});
