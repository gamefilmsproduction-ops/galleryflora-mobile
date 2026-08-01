import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';

const heroImage = require('../../assets/images/galleryflora-home-hero.jpg');
const heroContrastOverlay = {
  uri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id="hero-contrast" x1="0" y1="0" x2="1" y2="0.72">
          <stop offset="0" stop-color="white" stop-opacity="0.30" />
          <stop offset="0.48" stop-color="white" stop-opacity="0.20" />
          <stop offset="0.76" stop-color="white" stop-opacity="0.13" />
          <stop offset="1" stop-color="white" stop-opacity="0.10" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#hero-contrast)" />
    </svg>
  `)}`,
};

type HeroBannerProps = {
  isWide: boolean;
  onBecomeSupplier: () => void;
  onFindFlowers: () => void;
};

type AnimatedCtaProps = {
  backgroundColor: string;
  glowColor: string;
  glowShadow: string;
  isStacked: boolean;
  label: string;
  onPress: () => void;
  pulseDelayMs: number;
  reduceMotion: boolean;
};

const PULSE_SCALE = 1.018;
const PULSE_HALF_DURATION = 900;
const PULSE_PAUSE_DURATION = 1200;
const BASE_GLOW_OPACITY = 0.08;
const PEAK_GLOW_OPACITY = 0.26;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const premiumTitleShadow = Platform.select({
  web: { textShadow: '0 1px 3px rgba(18, 27, 22, 0.42)' },
  default: {
    textShadowColor: 'rgba(18, 27, 22, 0.42)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});

function useReducedMotion() {
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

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

function AnimatedCta({
  backgroundColor,
  glowColor,
  glowShadow,
  isStacked,
  label,
  onPress,
  pulseDelayMs,
  reduceMotion,
}: AnimatedCtaProps) {
  const [ambientScale] = useState(() => new Animated.Value(1));
  const [ambientGlow] = useState(() => new Animated.Value(BASE_GLOW_OPACITY));
  const [interactionScale] = useState(() => new Animated.Value(1));
  const [interactionTranslateY] = useState(() => new Animated.Value(0));
  const [interactionGlow] = useState(() => new Animated.Value(0));
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    ambientScale.stopAnimation();
    ambientGlow.stopAnimation();
    ambientScale.setValue(1);
    ambientGlow.setValue(reduceMotion ? 0 : BASE_GLOW_OPACITY);
    if (reduceMotion) return;

    const pulse = Animated.loop(Animated.sequence([
      Animated.delay(pulseDelayMs),
      Animated.parallel([
        Animated.sequence([
          Animated.timing(ambientScale, {
            duration: PULSE_HALF_DURATION,
            easing: Easing.inOut(Easing.sin),
            toValue: PULSE_SCALE,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(ambientScale, {
            duration: PULSE_HALF_DURATION,
            easing: Easing.inOut(Easing.sin),
            toValue: 1,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]),
        Animated.sequence([
          Animated.timing(ambientGlow, {
            duration: PULSE_HALF_DURATION,
            easing: Easing.inOut(Easing.sin),
            toValue: PEAK_GLOW_OPACITY,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(ambientGlow, {
            duration: PULSE_HALF_DURATION,
            easing: Easing.inOut(Easing.sin),
            toValue: BASE_GLOW_OPACITY,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ]),
      ]),
      Animated.delay(Math.max(0, PULSE_PAUSE_DURATION - pulseDelayMs)),
    ]));
    pulse.start();

    return () => {
      pulse.stop();
      ambientScale.stopAnimation();
      ambientGlow.stopAnimation();
    };
  }, [ambientGlow, ambientScale, pulseDelayMs, reduceMotion]);

  const animateInteraction = useCallback((
    toScale: number,
    toTranslateY: number,
    toGlow: number,
    spring = false,
  ) => {
    interactionScale.stopAnimation();
    interactionTranslateY.stopAnimation();
    interactionGlow.stopAnimation();
    if (reduceMotion) {
      interactionScale.setValue(toScale === 0.97 ? 0.97 : 1);
      interactionTranslateY.setValue(0);
      interactionGlow.setValue(0);
      return;
    }

    const scaleAnimation = spring
      ? Animated.spring(interactionScale, {
          damping: 14,
          mass: 0.55,
          stiffness: 260,
          toValue: toScale,
          useNativeDriver: USE_NATIVE_DRIVER,
        })
      : Animated.timing(interactionScale, {
          duration: 150,
          easing: Easing.out(Easing.quad),
          toValue: toScale,
          useNativeDriver: USE_NATIVE_DRIVER,
        });
    const translateAnimation = spring
      ? Animated.spring(interactionTranslateY, {
          damping: 16,
          mass: 0.55,
          stiffness: 260,
          toValue: toTranslateY,
          useNativeDriver: USE_NATIVE_DRIVER,
        })
      : Animated.timing(interactionTranslateY, {
          duration: 150,
          easing: Easing.out(Easing.quad),
          toValue: toTranslateY,
          useNativeDriver: USE_NATIVE_DRIVER,
        });

    Animated.parallel([
      scaleAnimation,
      translateAnimation,
      Animated.timing(interactionGlow, {
        duration: 170,
        easing: Easing.out(Easing.quad),
        toValue: toGlow,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [interactionGlow, interactionScale, interactionTranslateY, reduceMotion]);

  return (
    <Animated.View
      style={[
        styles.buttonMotion,
        isStacked && styles.buttonMotionStacked,
        {
          transform: [
            { scale: ambientScale },
            { scale: interactionScale },
            { translateY: interactionTranslateY },
          ],
        },
      ]}>
      <Animated.View
        style={[
          styles.ctaGlow,
          {
            backgroundColor: glowColor,
            boxShadow: glowShadow,
            opacity: Animated.add(ambientGlow, interactionGlow),
          },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        onBlur={() => setFocused(false)}
        onFocus={() => setFocused(true)}
        onHoverIn={() => {
          setHovered(true);
          animateInteraction(1.02, -2, 0.16);
        }}
        onHoverOut={() => {
          setHovered(false);
          animateInteraction(1, 0, 0, true);
        }}
        onPress={onPress}
        onPressIn={() => animateInteraction(0.97, 0, 0.1)}
        onPressOut={() => animateInteraction(hovered ? 1.02 : 1, hovered ? -2 : 0, hovered ? 0.16 : 0, true)}
        style={({ pressed }) => [
          styles.cta,
          { backgroundColor },
          focused && styles.ctaFocused,
          pressed && styles.ctaPressed,
        ]}>
        <Text adjustsFontSizeToFit minimumFontScale={0.86} numberOfLines={1} style={styles.ctaText}>
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function HeroBanner({ isWide, onBecomeSupplier, onFindFlowers }: HeroBannerProps) {
  const { width } = useWindowDimensions();
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const isCompact = width < 350;
  const [opacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(12));

  useEffect(() => {
    if (reduceMotion === null) return;
    if (reduceMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }

    const entrance = Animated.parallel([
      Animated.timing(opacity, {
        duration: 390,
        easing: Easing.out(Easing.cubic),
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(translateY, {
        duration: 390,
        easing: Easing.out(Easing.cubic),
        toValue: 0,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]);
    entrance.start();

    return () => entrance.stop();
  }, [opacity, reduceMotion, translateY]);

  return (
    <Animated.View
      style={[
        styles.banner,
        isCompact && styles.bannerCompact,
        isWide && styles.bannerWide,
        { opacity, transform: [{ translateY }] },
      ]}>
      <Image
        accessibilityLabel="GalleryFlora pink and white flower marketplace"
        cachePolicy="memory-disk"
        contentFit="cover"
        contentPosition={isWide ? 'right center' : { left: '47%', top: 'center' }}
        source={heroImage}
        style={styles.image}
        transition={reduceMotion ? 0 : 220}
      />
      <Image
        accessible={false}
        contentFit="fill"
        source={heroContrastOverlay}
        style={styles.imageOverlay}
      />

      <View style={[styles.copy, isCompact && styles.copyCompact, isWide && styles.copyWide]}>
        <View>
          <Text style={[styles.title, isCompact && styles.titleCompact, isWide && styles.titleWide]}>
            {t('home.heroInternational')}
          </Text>
          <Text style={[styles.title, styles.titleAccent, isCompact && styles.titleCompact, isWide && styles.titleWide]}>
            {t('home.heroMarketplace')}
          </Text>
          <Text style={[styles.title, isCompact && styles.titleCompact, isWide && styles.titleWide]}>
            {t('home.heroSuppliers')}
          </Text>
        </View>

        <View style={[styles.actions, isCompact && styles.actionsStacked]}>
          <AnimatedCta
            backgroundColor={colors.primary}
            glowColor="rgba(16, 184, 102, 0.58)"
            glowShadow="0 0 18px rgba(16, 184, 102, 0.58)"
            isStacked={isCompact}
            label={t('home.findFlowers')}
            onPress={onFindFlowers}
            pulseDelayMs={0}
            reduceMotion={reduceMotion === true}
          />
          <AnimatedCta
            backgroundColor={colors.accent}
            glowColor="rgba(255, 116, 107, 0.55)"
            glowShadow="0 0 18px rgba(255, 116, 107, 0.55)"
            isStacked={isCompact}
            label={t('home.becomeSupplier')}
            onPress={onBecomeSupplier}
            pulseDelayMs={600}
            reduceMotion={reduceMotion === true}
          />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: radius.xl,
    height: 370,
    marginTop: spacing.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  bannerCompact: { height: 390 },
  bannerWide: { height: 410 },
  image: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
  imageOverlay: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    pointerEvents: 'none',
    right: 0,
    top: 0,
  },
  copy: {
    flex: 1,
    justifyContent: 'center',
    maxWidth: 560,
    padding: spacing.xl,
  },
  copyCompact: { padding: spacing.lg },
  copyWide: { maxWidth: 680, padding: spacing.xxxl },
  title: {
    ...premiumTitleShadow,
    color: colors.surface,
    fontFamily: typography.display.fontFamily,
    fontSize: 32,
    fontWeight: '600',
    letterSpacing: 1,
    lineHeight: 35,
  },
  titleCompact: { fontSize: 28, letterSpacing: 0.2, lineHeight: 31 },
  titleWide: { fontSize: 46, lineHeight: 51 },
  titleAccent: { color: colors.accent, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
    maxWidth: 430,
  },
  actionsStacked: { flexDirection: 'column', gap: spacing.sm, maxWidth: 220 },
  buttonMotion: { flex: 1 },
  buttonMotionStacked: {
    flexBasis: 'auto',
    flexGrow: 0,
    flexShrink: 0,
    minHeight: layout.minTouchTarget,
    width: '100%',
  },
  ctaGlow: {
    borderRadius: radius.md,
    bottom: 0,
    left: 0,
    position: 'absolute',
    pointerEvents: 'none',
    right: 0,
    top: 0,
    transform: [{ scale: 1.04 }],
  },
  cta: {
    alignItems: 'center',
    borderColor: 'transparent',
    borderRadius: radius.md,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: spacing.md,
  },
  ctaFocused: {
    borderColor: colors.surface,
    boxShadow: '0 0 0 3px rgba(23, 32, 28, 0.32)',
  },
  ctaPressed: { opacity: 0.9 },
  ctaText: { ...typography.label, color: colors.surface, fontWeight: '600', textAlign: 'center' },
});
