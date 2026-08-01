import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { EmptyState } from '@/src/components/EmptyState';
import { Price } from '@/src/components/Price';
import { Screen } from '@/src/components/Screen';
import { routes } from '@/src/constants/routes';
import { colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useCart } from '@/src/context/CartContext';
import type { CartItem } from '@/src/types/models';
import { useI18n } from '@/src/i18n';

function CartLine({ item }: { item: CartItem }) {
  const { decreaseQuantity, increaseQuantity, removeItem } = useCart();
  const { t } = useI18n();
  const attributes = Object.values(item.selectedAttributes).filter(Boolean);
  const lineMoney = { ...item.unitPrice, amount: item.unitPrice.amount * item.quantity, range: null };

  return (
    <View style={styles.line}>
      <Pressable accessibilityRole="button" onPress={() => router.push(routes.product(item.productId))} style={styles.productLink}>
        {item.image ? (
          <Image contentFit="cover" source={item.image.thumbnailUrl || item.image.url} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.imagePlaceholder]}>
            <Ionicons color={colors.primaryDark} name="flower-outline" size={28} />
          </View>
        )}
        <View style={styles.lineCopy}>
          <Text numberOfLines={2} style={styles.lineName}>{item.productName}</Text>
          {attributes.length || item.selectedStemLength ? (
            <Text numberOfLines={2} style={styles.options}>{attributes.length ? attributes.join(' · ') : item.selectedStemLength}</Text>
          ) : null}
          <Price money={item.unitPrice} style={styles.unitPrice} />
        </View>
      </Pressable>

      <View style={styles.lineActions}>
        <View accessibilityLabel={`${t('product.quantity')}: ${item.productName}`} style={styles.stepper}>
          <Pressable
            accessibilityLabel={`${t('product.decrease')} ${item.productName}`}
            accessibilityRole="button"
            disabled={item.quantity <= 1}
            onPress={() => decreaseQuantity(item.key)}
            style={({ pressed }) => [styles.stepButton, item.quantity <= 1 && styles.disabledStep, pressed && styles.pressed]}>
            <Ionicons color={colors.text} name="remove" size={18} />
          </Pressable>
          <Text accessibilityLabel={`${item.quantity} ${t('product.quantity').toLocaleLowerCase()}`} style={styles.quantity}>{item.quantity}</Text>
          <Pressable
            accessibilityLabel={`${t('product.increase')} ${item.productName}`}
            accessibilityRole="button"
            onPress={() => increaseQuantity(item.key)}
            style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}>
            <Ionicons color={colors.text} name="add" size={18} />
          </Pressable>
        </View>
        <Price money={lineMoney} style={styles.lineTotal} />
        <Pressable
          accessibilityLabel={`${t('cart.clear')} ${item.productName}`}
          accessibilityRole="button"
          onPress={() => removeItem(item.key)}
          style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
          <Ionicons color={colors.danger} name="trash-outline" size={19} />
        </Pressable>
      </View>
    </View>
  );
}

export function CartMarketplace() {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const { clearCart, isHydrated, itemCount, items, subtotal } = useCart();
  const isWide = width >= 900;
  const subtotalMoney = items[0] ? { ...items[0].unitPrice, amount: subtotal, range: null } : null;
  const cartSummary = `${items.length} ${items.length === 1 ? t('cart.product') : t('cart.products')} · ${itemCount} ${itemCount === 1 ? t('cart.unit') : t('cart.units')}`;

  if (!isHydrated) {
    return (
      <Screen>
        <View accessibilityLabel={t('cart.title')} style={styles.loadingCard} />
      </Screen>
    );
  }

  if (!items.length) {
    return (
      <Screen>
        <EmptyState
          actionLabel={t('cart.continue')}
          description={t('cart.emptyDescription')}
          icon="bag-handle-outline"
          onAction={() => router.replace(routes.catalog)}
          title={t('cart.emptyTitle')}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.headingRow}>
        <View>
          <Text style={styles.eyebrow}>{t('cart.eyebrow')}</Text>
          <Text style={styles.title}>{t('cart.title')}</Text>
          <Text style={styles.subtitle}>{cartSummary}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={clearCart} style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}>
          <Text style={styles.clearText}>{t('cart.clear')}</Text>
        </Pressable>
      </View>

      <View style={[styles.layout, isWide && styles.layoutWide]}>
        <View style={styles.lines}>
          {items.map((item) => <CartLine item={item} key={item.key} />)}
        </View>
        <View style={[styles.summary, isWide && styles.summaryWide]}>
          <Text style={styles.summaryTitle}>{t('cart.orderSummary')}</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>{t('cart.subtotal')}</Text>
            {subtotalMoney ? <Price money={subtotalMoney} style={styles.summaryPrice} /> : null}
          </View>
          <Text style={styles.summaryNote}>{t('cart.deliveryNote')}</Text>
          <View accessibilityLabel={t('cart.checkout')} accessibilityState={{ disabled: true }} style={styles.checkoutDisabled}>
            <Ionicons color={colors.surface} name="lock-closed-outline" size={18} />
            <Text style={styles.checkoutText}>{t('cart.checkout')}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push(routes.catalog)} style={({ pressed }) => [styles.continueButton, pressed && styles.pressed]}>
            <Text style={styles.continueText}>{t('cart.continue')}</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loadingCard: { backgroundColor: colors.surface, borderRadius: radius.lg, height: 220, marginTop: spacing.xl },
  headingRow: { alignItems: 'flex-end', flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xl, marginTop: spacing.lg },
  eyebrow: { ...typography.caption, color: colors.primaryDark, fontWeight: '800', letterSpacing: 1.1 },
  title: { ...typography.h1, color: colors.text, marginTop: spacing.xs },
  subtitle: { ...typography.body, color: colors.mutedText, marginTop: spacing.xs },
  clearButton: { minHeight: layout.minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.sm },
  clearText: { ...typography.label, color: colors.danger },
  layout: { gap: spacing.lg },
  layoutWide: { alignItems: 'flex-start', flexDirection: 'row' },
  lines: { flex: 1, gap: spacing.md, minWidth: 0 },
  line: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, gap: spacing.md, padding: spacing.md, ...shadows.card },
  productLink: { flexDirection: 'row', gap: spacing.md, minWidth: 0 },
  image: { backgroundColor: colors.surfaceMuted, borderRadius: radius.md, height: 88, width: 88 },
  imagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  lineCopy: { flex: 1, minWidth: 0 },
  lineName: { ...typography.label, color: colors.text, fontSize: 16 },
  options: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  unitPrice: { fontSize: 14, lineHeight: 20, marginTop: spacing.sm },
  lineActions: { alignItems: 'center', borderTopColor: colors.border, borderTopWidth: 1, flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between', paddingTop: spacing.md },
  stepper: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row' },
  stepButton: { alignItems: 'center', height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  disabledStep: { opacity: 0.35 },
  quantity: { ...typography.label, color: colors.text, minWidth: 26, textAlign: 'center' },
  lineTotal: { flex: 1, fontSize: 16, lineHeight: 22, textAlign: 'right' },
  removeButton: { alignItems: 'center', height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  summary: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, padding: spacing.xl, ...shadows.card },
  summaryWide: { flexBasis: 340 },
  summaryTitle: { ...typography.h2, color: colors.text },
  summaryRow: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg, paddingBottom: spacing.lg },
  summaryLabel: { ...typography.body, color: colors.mutedText },
  summaryPrice: { fontSize: 21, lineHeight: 27 },
  summaryNote: { ...typography.caption, color: colors.mutedText, marginTop: spacing.lg },
  checkoutDisabled: { alignItems: 'center', backgroundColor: colors.mutedText, borderRadius: radius.md, flexDirection: 'row', gap: spacing.sm, justifyContent: 'center', marginTop: spacing.lg, minHeight: 48, opacity: 0.72 },
  checkoutText: { ...typography.label, color: colors.surface },
  continueButton: { alignItems: 'center', borderColor: colors.primary, borderRadius: radius.md, borderWidth: 1, justifyContent: 'center', marginTop: spacing.md, minHeight: 48 },
  continueText: { ...typography.label, color: colors.primaryDark },
  pressed: { opacity: 0.68 },
});
