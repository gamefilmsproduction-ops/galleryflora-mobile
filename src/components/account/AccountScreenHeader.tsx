import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { routes } from '@/src/constants/routes';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useI18n, type TranslationKey } from '@/src/i18n';

type AccountScreenHeaderProps = {
  title?: string;
  titleKey: TranslationKey;
  subtitleKey?: TranslationKey;
  showBack?: boolean;
};

export function AccountScreenHeader({ title, titleKey, subtitleKey, showBack = true }: AccountScreenHeaderProps) {
  const { t } = useI18n();
  const goToAccount = () => router.replace('/account' as never);
  const goHome = () => router.replace(routes.home as never);

  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        {showBack ? (
          <Pressable
            accessibilityLabel={t('account.backToDashboard')}
            accessibilityRole="button"
            hitSlop={8}
            onPress={goToAccount}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <Ionicons color={colors.text} name="arrow-back" size={20} />
          </Pressable>
        ) : <View style={styles.iconPlaceholder} />}
        <View accessibilityLabel="GalleryFlora" style={styles.brand}>
          <View style={styles.mark}><Ionicons color={colors.surface} name="leaf" size={16} /></View>
          <Text style={styles.brandName}>GalleryFlora</Text>
        </View>
        <Pressable
          accessibilityLabel={t('account.backToMarketplace')}
          accessibilityRole="button"
          hitSlop={8}
          onPress={goHome}
          style={({ pressed }) => [styles.homeButton, pressed && styles.pressed]}>
          <Ionicons color={colors.primaryDark} name="home-outline" size={17} />
          <Text style={styles.homeText}>{t('account.home')}</Text>
        </Pressable>
      </View>
      <Text style={styles.title}>{title ?? t(titleKey)}</Text>
      {subtitleKey ? <Text style={styles.subtitle}>{t(subtitleKey)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: spacing.sm, width: '100%' },
  topRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: layout.minTouchTarget },
  iconButton: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  iconPlaceholder: { height: layout.minTouchTarget, width: layout.minTouchTarget },
  brand: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  mark: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.sm, height: 30, justifyContent: 'center', width: 30 },
  brandName: { ...typography.label, color: colors.text, fontSize: 16 },
  homeButton: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.sm },
  homeText: { ...typography.caption, color: colors.primaryDark, fontWeight: '700' },
  title: { ...typography.h1, color: colors.text, marginTop: spacing.lg },
  subtitle: { ...typography.body, color: colors.mutedText, marginTop: spacing.xs },
  pressed: { opacity: 0.7 },
});
