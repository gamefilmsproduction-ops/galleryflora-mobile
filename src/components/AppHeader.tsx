import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { routes } from '@/src/constants/routes';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useCart } from '@/src/context/CartContext';

export function AppHeader() {
  const { itemCount } = useCart();
  const badgeLabel = itemCount > 99 ? '99+' : String(itemCount);
  return (
    <View style={styles.header}>
      <View accessibilityLabel="GalleryFlora" style={styles.brand}>
        <View style={styles.mark}>
          <Ionicons color={colors.surface} name="leaf" size={20} />
        </View>
        <View>
          <Text style={styles.name}>GalleryFlora</Text>
          <Text style={styles.tagline}>WHOLESALE FLOWERS</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityLabel="Search"
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => router.push(routes.search)}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <Ionicons color={colors.text} name="search-outline" size={22} />
        </Pressable>
        <Pressable
          accessibilityLabel={`Cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => router.push(routes.cart)}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <Ionicons color={colors.text} name="bag-handle-outline" size={22} />
          {itemCount ? (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{badgeLabel}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 68,
    paddingVertical: spacing.sm,
  },
  brand: {
    alignItems: 'center',
    flexDirection: 'row',
    flexShrink: 1,
    gap: spacing.sm,
  },
  mark: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  name: {
    ...typography.h2,
    color: colors.text,
    fontSize: 19,
    lineHeight: 22,
  },
  tagline: {
    ...typography.caption,
    color: colors.primaryDark,
    fontSize: 9,
    letterSpacing: 0.9,
    lineHeight: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    overflow: 'visible',
  },
  action: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    height: layout.minTouchTarget,
    justifyContent: 'center',
    overflow: 'visible',
    position: 'relative',
    width: layout.minTouchTarget,
  },
  cartBadge: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 2,
    height: 18,
    justifyContent: 'center',
    position: 'absolute',
    right: 2,
    top: 2,
    minWidth: 18,
    paddingHorizontal: 3,
  },
  cartBadgeText: {
    ...typography.caption,
    color: colors.surface,
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 11,
  },
  pressed: {
    opacity: 0.65,
  },
});
