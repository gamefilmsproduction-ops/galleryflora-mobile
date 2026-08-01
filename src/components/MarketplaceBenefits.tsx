import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
  useWindowDimensions,
} from 'react-native';

import { breakpoints, colors, radius, spacing, typography } from '@/src/constants/theme';
import { useI18n, type TranslationKey } from '@/src/i18n';

type IconName = ComponentProps<typeof Ionicons>['name'];

type Benefit = {
  icon: IconName;
  labelKey: TranslationKey;
  value: string;
};

const benefits: Benefit[] = [
  { icon: 'git-network-outline', labelKey: 'home.suppliers', value: '127+' },
  { icon: 'cube-outline', labelKey: 'home.products', value: '68 000+' },
  { icon: 'globe-outline', labelKey: 'home.countries', value: '14' },
  { icon: 'calendar-number-outline', labelKey: 'home.ordersPerMonth', value: '1 200+' },
];

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const premiumContainerShadow = Platform.select({
  web: { boxShadow: '0 10px 28px rgba(20, 39, 30, 0.06)' },
  default: {
    elevation: 2,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 13,
  },
}) as ViewStyle;

const premiumIconShadow = Platform.select({
  web: { boxShadow: '0 5px 14px rgba(7, 139, 75, 0.075)' },
  default: {
    elevation: 1,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 7,
  },
}) as ViewStyle;

function useReducedMotion() {
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let isMounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (isMounted) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}

function BenefitItem({ benefit, index, isWide, reduceMotion, label }: {
  benefit: Benefit;
  index: number;
  isWide: boolean;
  label: string;
  reduceMotion: boolean;
}) {
  const [iconMotion] = useState(() => new Animated.Value(0));

  useEffect(() => {
    iconMotion.stopAnimation();
    iconMotion.setValue(0);
    if (reduceMotion) return;

    const motion = Animated.loop(Animated.sequence([
      Animated.delay(index * 180),
      Animated.timing(iconMotion, {
        duration: 2300,
        easing: Easing.inOut(Easing.sin),
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(iconMotion, {
        duration: 2300,
        easing: Easing.inOut(Easing.sin),
        toValue: 0,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.delay(1800),
    ]));
    motion.start();

    return () => {
      motion.stop();
      iconMotion.stopAnimation();
    };
  }, [iconMotion, index, reduceMotion]);

  const translateY = iconMotion.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5] });
  const rotate = iconMotion.interpolate({ inputRange: [0, 1], outputRange: ['-0.35deg', '0.35deg'] });

  return (
    <View
      accessibilityLabel={`${benefit.value} ${label}`}
      style={[
        styles.item,
        isWide ? styles.itemWide : styles.itemMobile,
        isWide && index > 0 && styles.dividerLeft,
        !isWide && index % 2 === 1 && styles.dividerLeft,
        !isWide && index >= 2 && styles.dividerTop,
      ]}>
      <Animated.View style={[styles.iconWrap, { transform: [{ translateY }, { rotate }] }]}>
        <View style={styles.iconGlow} />
        <Ionicons color={colors.primaryDark} name={benefit.icon} size={16} />
      </Animated.View>
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.value}>{benefit.value}</Text>
        <Text numberOfLines={2} style={styles.label}>{label}</Text>
      </View>
    </View>
  );
}

export function MarketplaceBenefits() {
  const { width } = useWindowDimensions();
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const isWide = width >= breakpoints.tablet;

  return (
    <View accessibilityLabel={t('home.marketplaceAtGlance')} style={styles.section}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.eyebrow}>{t('home.network')}</Text>
          <Text style={styles.heading}>{t('home.marketplaceAtGlance')}</Text>
        </View>
        <View style={styles.headingMark} />
      </View>

      <View
        accessibilityLabel={t('home.marketplaceAtGlance')}
        style={[styles.statsContainer, isWide && styles.statsContainerWide]}>
        <View style={styles.containerGlow} />
        {benefits.map((benefit, index) => (
          <BenefitItem
            benefit={benefit}
            index={index}
            isWide={isWide}
            key={benefit.labelKey}
            label={t(benefit.labelKey)}
            reduceMotion={reduceMotion}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.lg, minWidth: 0, width: '100%' },
  headingRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  headingCopy: { flex: 1, minWidth: 0 },
  eyebrow: {
    ...typography.caption,
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 1.2,
    lineHeight: 14,
  },
  heading: {
    color: colors.text,
    fontFamily: typography.h2.fontFamily,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.15,
    lineHeight: 23,
    marginTop: 3,
  },
  headingMark: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 3,
    marginLeft: spacing.md,
    opacity: 0.24,
    pointerEvents: 'none',
    width: 30,
  },
  statsContainer: {
    ...premiumContainerShadow,
    backgroundColor: '#FEFFFE',
    borderColor: 'rgba(213, 225, 218, 0.9)',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    minWidth: 0,
    overflow: 'hidden',
    padding: 4,
    position: 'relative',
    width: '100%',
  },
  statsContainerWide: { flexWrap: 'nowrap' },
  containerGlow: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    height: 56,
    opacity: 0.18,
    pointerEvents: 'none',
    position: 'absolute',
    right: 0,
    top: -28,
    width: 56,
  },
  item: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 78,
    minWidth: 0,
    paddingHorizontal: 9,
    position: 'relative',
  },
  itemMobile: { width: '50%' },
  itemWide: { flex: 1 },
  dividerLeft: { borderLeftColor: 'rgba(213, 225, 218, 0.78)', borderLeftWidth: 1 },
  dividerTop: { borderTopColor: 'rgba(213, 225, 218, 0.78)', borderTopWidth: 1 },
  iconWrap: {
    ...premiumIconShadow,
    alignItems: 'center',
    backgroundColor: 'rgba(232, 248, 240, 0.88)',
    borderColor: 'rgba(16, 184, 102, 0.13)',
    borderRadius: 10,
    borderWidth: 1,
    flexShrink: 0,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  iconGlow: {
    backgroundColor: colors.mint,
    borderRadius: radius.pill,
    height: 18,
    opacity: 0.16,
    pointerEvents: 'none',
    position: 'absolute',
    width: 18,
  },
  copy: { flex: 1, marginLeft: spacing.sm, minWidth: 0 },
  value: {
    color: colors.text,
    fontFamily: typography.h1.fontFamily,
    fontSize: 21,
    fontWeight: '600',
    letterSpacing: -0.24,
    lineHeight: 25,
  },
  label: {
    ...typography.body,
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '400',
    letterSpacing: 0.05,
    lineHeight: 15,
    marginTop: 0,
  },
});
