import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { routes } from '@/src/constants/routes';
import { colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useCart } from '@/src/context/CartContext';
import { useI18n } from '@/src/i18n';

export function AppHeader() {
  const { itemCount } = useCart();
  const [languageVisible, setLanguageVisible] = useState(false);
  const { language, languageOption, languageOptions, setLanguage, t } = useI18n();
  const badgeLabel = itemCount > 99 ? '99+' : String(itemCount);
  const selectLanguage = (nextLanguage: typeof language) => {
    setLanguage(nextLanguage);
    setLanguageVisible(false);
  };

  return (
    <>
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
            accessibilityLabel={"Language, " + language}
            accessibilityRole="button"
            accessibilityState={{ expanded: languageVisible }}
            hitSlop={8}
            onPress={() => setLanguageVisible(true)}
            style={({ pressed }) => [styles.languageAction, pressed && styles.pressed]}>
            <Text style={styles.languageCode}>{languageOption.flag}</Text>
            <Ionicons color={colors.mutedText} name="chevron-down" size={14} />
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
      <Modal
        animationType="fade"
        onRequestClose={() => setLanguageVisible(false)}
        transparent
        visible={languageVisible}>
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityLabel="Close language selector"
            accessibilityRole="button"
            onPress={() => setLanguageVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.languageMenu}>
            <Text style={styles.languageTitle}>{t('language')}</Text>
            {languageOptions.map((option) => (
              <Pressable
                accessibilityLabel={t(option.labelKey)}
                accessibilityRole="radio"
                accessibilityState={{ checked: language === option.code }}
                key={option.code}
                onPress={() => selectLanguage(option.code)}
                style={({ pressed }) => [styles.languageOption, pressed && styles.pressed]}>
                <Text style={styles.languageFlag}>{option.flag}</Text>
                <Text style={[styles.languageOptionText, language === option.code && styles.languageOptionSelected]}>{t(option.labelKey)}</Text>
                {language === option.code ? <Ionicons color={colors.primaryDark} name="checkmark" size={18} /> : null}
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </>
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
  languageAction: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 2,
    height: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    width: 58,
  },
  languageCode: {
    ...typography.caption,
    color: colors.text,
    fontSize: 18,
    lineHeight: 22,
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
  modalBackdrop: {
    alignItems: 'flex-end',
    backgroundColor: 'rgba(15, 31, 24, 0.18)',
    flex: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingTop: 74,
  },
  languageMenu: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    minWidth: 190,
    padding: spacing.sm,
    ...shadows.card,
  },
  languageTitle: {
    ...typography.caption,
    color: colors.mutedText,
    fontWeight: '700',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  languageOption: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 42,
    paddingHorizontal: spacing.sm,
  },
  languageFlag: { fontSize: 18, marginRight: spacing.sm },
  languageOptionText: {
    ...typography.body,
    color: colors.text,
    fontSize: 14,
  },
  languageOptionSelected: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
});
