import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Fragment, memo, useCallback, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { AppSupplier } from '@/src/api/suppliers';
import { colors, radius, spacing, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';

type SupplierCardProps = {
  compact?: boolean;
  entranceIndex?: number;
  onPress?: () => void;
  supplier: AppSupplier;
  width: number;
};

const AnimatedImage = Animated.createAnimatedComponent(Image);
const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const COMPACT_CARD_HEIGHT = 205;
const GRID_CARD_HEIGHT = 222;
const ecuadorFlagImage = {
  uri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="48" height="32" viewBox="0 0 48 32">
      <rect width="48" height="16" fill="#f7d116" />
      <rect y="16" width="48" height="8" fill="#003893" />
      <rect y="24" width="48" height="8" fill="#ce1126" />
      <circle cx="24" cy="16" r="4.1" fill="#f4c542" stroke="#7c5424" stroke-width="0.8" />
      <path d="M21.7 17.9h4.6l-1.1-4h-2.4z" fill="#2d7f49" />
      <path d="M22.2 14.3c.8-1.4 2.8-1.4 3.6 0" fill="none" stroke="#7c5424" stroke-width="0.7" />
    </svg>
  `)}`,
};
const supplierOverlay = {
  uri: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id="supplier-overlay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#09271a" stop-opacity="0.12" />
          <stop offset="0.38" stop-color="#09271a" stop-opacity="0.24" />
          <stop offset="0.72" stop-color="#071b12" stop-opacity="0.72" />
          <stop offset="1" stop-color="#06140e" stop-opacity="0.92" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#supplier-overlay)" />
    </svg>
  `)}`,
};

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

function countryCodeToFlag(countryCode: string | null): string | null {
  const normalized = countryCode?.trim().toUpperCase();
  if (!normalized || !/^[A-Z]{2}$/.test(normalized)) return null;
  return String.fromCodePoint(...[...normalized].map((letter) => 127397 + letter.charCodeAt(0)));
}

function starIcon(rating: number, position: number): 'star' | 'star-half' | 'star-outline' {
  const fill = rating - position;
  if (fill >= 0.75) return 'star';
  if (fill >= 0.25) return 'star-half';
  return 'star-outline';
}

type SupplierImageGalleryProps = {
  imageScale: Animated.Value;
  images: string[];
  productName: string;
  reduceMotion: boolean;
};

function SupplierImageGallery({ imageScale, images, productName, reduceMotion }: SupplierImageGalleryProps) {
  const visibleImages = images.filter(Boolean).slice(0, 3);

  const renderTile = (image: string | undefined, style: object, iconSize: number) => {
    if (!image) {
      return (
        <View accessibilityLabel={`${productName} banner unavailable`} style={[styles.galleryTile, style, styles.galleryPlaceholder]}>
          <Ionicons color="rgba(16, 105, 67, 0.46)" name="flower-outline" size={iconSize} />
        </View>
      );
    }

    return (
      <View style={[styles.galleryTile, style]}>
        <AnimatedImage
          accessibilityLabel={`${productName} supplier image`}
          cachePolicy="memory-disk"
          contentFit="cover"
          contentPosition="center"
          source={image}
          style={[styles.galleryImage, { transform: [{ scale: imageScale }] }]}
          transition={reduceMotion ? 0 : 180}
        />
      </View>
    );
  };

  if (!visibleImages.length) {
    return <View style={styles.supplierGallery}>{renderTile(undefined, styles.galleryMain, 58)}</View>;
  }

  return (
    <View style={styles.supplierGallery}>
      {renderTile(visibleImages[0], styles.galleryMain, 58)}
      {visibleImages.length > 1 ? (
        <View style={styles.gallerySide}>
          {visibleImages.slice(1).map((image, index) => (
            <Fragment key={`supplier-image-${image}-${index}`}>
              {renderTile(image, styles.gallerySecondary, 24)}
            </Fragment>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function SupplierCardComponent({
  compact = false,
  entranceIndex = 0,
  onPress,
  supplier,
  width,
}: SupplierCardProps) {
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();
  const isNarrow = width < 190;
  const rating = Math.max(0, Math.min(5, supplier.rating ?? 0));
  const countryFlag = countryCodeToFlag(supplier.countryCode);
  const useEcuadorFlagImage = Platform.OS === 'web' && supplier.countryCode?.toUpperCase() === 'EC';
  const countryLabel = supplier.countryName ?? supplier.location;
  const supplierImages = supplier.images.length ? supplier.images : supplier.bannerUrl ? [supplier.bannerUrl] : [];
  const [opacity] = useState(() => new Animated.Value(1));
  const [translateX] = useState(() => new Animated.Value(0));
  const [hoverTranslateY] = useState(() => new Animated.Value(0));
  const [interactionScale] = useState(() => new Animated.Value(1));
  const [imageScale] = useState(() => new Animated.Value(1));
  const cardHeight = compact ? COMPACT_CARD_HEIGHT : GRID_CARD_HEIGHT;
  const navigate = onPress ?? (() => router.push({ pathname: '/supplier/[id]', params: { id: String(supplier.id) } }));
  const accessibilityDetails = [
    `${t('home.viewStore')} ${supplier.name}`,
    `${rating.toFixed(1)} rating from ${supplier.reviewCount} reviews`,
    countryLabel,
    t('supplier.priceOnRequest'),
  ].filter(Boolean).join(', ');

  useEffect(() => {
    opacity.stopAnimation();
    translateX.stopAnimation();
    imageScale.stopAnimation();

    if (reduceMotion) {
      opacity.setValue(1);
      translateX.setValue(0);
      imageScale.setValue(1);
      return;
    }

    opacity.setValue(0);
    translateX.setValue(10);
    imageScale.setValue(1.015);
    const entrance = Animated.parallel([
      Animated.timing(opacity, {
        delay: Math.min(entranceIndex, 5) * 70,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(translateX, {
        delay: Math.min(entranceIndex, 5) * 70,
        damping: 18,
        mass: 0.75,
        stiffness: 150,
        toValue: 0,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(imageScale, {
        delay: Math.min(entranceIndex, 5) * 70,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]);
    entrance.start();

    return () => entrance.stop();
  }, [entranceIndex, imageScale, opacity, reduceMotion, translateX]);

  const animateValue = useCallback((value: Animated.Value, toValue: number, spring = false) => {
    value.stopAnimation();
    if (reduceMotion) {
      value.setValue(toValue);
      return;
    }
    const animation = spring
      ? Animated.spring(value, {
          damping: 16,
          mass: 0.65,
          stiffness: 230,
          toValue,
          useNativeDriver: USE_NATIVE_DRIVER,
        })
      : Animated.timing(value, {
          duration: 180,
          easing: Easing.out(Easing.cubic),
          toValue,
          useNativeDriver: USE_NATIVE_DRIVER,
        });
    animation.start();
  }, [reduceMotion]);

  return (
    <Animated.View
      style={[
        styles.animatedCard,
        {
          height: cardHeight,
          opacity,
          transform: [{ translateX }, { translateY: hoverTranslateY }, { scale: interactionScale }],
          width,
        },
      ]}>
      <Pressable
        accessibilityHint="Opens this supplier profile and its real products"
        accessibilityLabel={accessibilityDetails}
        accessibilityRole="button"
        onHoverIn={() => {
          animateValue(hoverTranslateY, -2);
          animateValue(imageScale, 1.02);
        }}
        onHoverOut={() => {
          animateValue(hoverTranslateY, 0);
          animateValue(imageScale, 1);
        }}
        onPress={navigate}
        onPressIn={() => animateValue(interactionScale, 0.97)}
        onPressOut={() => animateValue(interactionScale, 1, true)}
        style={styles.card}>
        <SupplierImageGallery
          imageScale={imageScale}
          images={supplierImages}
          productName={supplier.name}
          reduceMotion={reduceMotion}
        />

        <View style={styles.busyImageOverlay} />
        <Image
          accessible={false}
          contentFit="fill"
          source={supplierOverlay}
          style={styles.overlayImage}
        />

        <View style={[styles.flagChip, isNarrow && styles.flagChipNarrow]}>
          {useEcuadorFlagImage ? (
            <Image accessibilityLabel="Ecuador flag" contentFit="cover" source={ecuadorFlagImage} style={styles.flagImage} />
          ) : countryFlag ? (
            <Text accessibilityLabel={countryLabel ?? t('supplier.country')} style={styles.flagText}>{countryFlag}</Text>
          ) : (
            <Ionicons accessibilityLabel={t('product.countryUnavailable')} color={colors.primaryDark} name="globe-outline" size={17} />
          )}
        </View>

        <View style={[styles.avatarFrame, isNarrow && styles.avatarFrameNarrow]}>
          {supplier.avatarUrl ? (
            <Image
              accessibilityLabel={`${supplier.name} logo`}
              cachePolicy="memory-disk"
              contentFit="cover"
              source={supplier.avatarUrl}
              style={styles.avatarImage}
              transition={reduceMotion ? 0 : 180}
            />
          ) : (
            <Ionicons color={colors.primaryDark} name="storefront-outline" size={21} />
          )}
        </View>

        <View style={[styles.content, isNarrow && styles.contentNarrow]}>
          <Text numberOfLines={2} style={[styles.name, isNarrow && styles.nameNarrow]}>{supplier.name}</Text>

          <View accessibilityLabel={`${rating.toFixed(1)} out of 5 stars, ${supplier.reviewCount} reviews`} style={styles.ratingRow}>
            <View style={styles.stars}>
              {[0, 1, 2, 3, 4].map((position) => (
                <Ionicons
                  color={colors.star}
                  key={position}
                  name={starIcon(rating, position)}
                  size={isNarrow ? 10 : 12}
                />
              ))}
            </View>
            <Text style={[styles.ratingText, isNarrow && styles.ratingTextNarrow]}>{rating.toFixed(1)} ({supplier.reviewCount})</Text>
          </View>

          <View style={styles.countryRow}>
            <Ionicons color="rgba(255, 255, 255, 0.82)" name="location-outline" size={12} />
            <Text numberOfLines={1} style={styles.countryText}>{countryLabel ?? t('product.countryUnavailable')}</Text>
          </View>

          <View style={styles.footerRow}>
            <Text numberOfLines={1} style={[styles.priceText, isNarrow && styles.priceTextNarrow]}>{t('supplier.priceOnRequest')}</Text>
            <View style={[styles.viewButton, isNarrow && styles.viewButtonNarrow]}>
              <Text style={[styles.viewButtonText, isNarrow && styles.viewButtonTextNarrow]}>{t('home.viewStore')}</Text>
              <Ionicons color={colors.surface} name="arrow-forward" size={isNarrow ? 11 : 13} />
            </View>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export const SupplierCard = memo(SupplierCardComponent);

const styles = StyleSheet.create({
  animatedCard: {
    borderRadius: radius.lg,
    ...Platform.select({
      web: { boxShadow: '0 12px 30px rgba(9, 36, 24, 0.16)' },
      default: { elevation: 5, shadowColor: '#092418', shadowOffset: { height: 7, width: 0 }, shadowOpacity: 0.18, shadowRadius: 12 },
    }),
  },
  card: {
    backgroundColor: '#dfece5',
    borderColor: 'rgba(255, 255, 255, 0.46)',
    borderRadius: radius.lg,
    borderWidth: 1,
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  supplierGallery: { bottom: 0, flexDirection: 'row', gap: 3, left: 0, position: 'absolute', right: 0, top: 0 },
  galleryMain: { flex: 2.15, minWidth: 0 },
  gallerySide: { flex: 1, gap: 3, minWidth: 0 },
  gallerySecondary: { minHeight: 0 },
  galleryTile: { backgroundColor: '#dfece5', borderRadius: radius.sm, flex: 1, overflow: 'hidden' },
  galleryImage: { height: '100%', width: '100%' },
  galleryPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  fallbackPetal: { backgroundColor: 'rgba(255,255,255,0.38)', borderRadius: 999, pointerEvents: 'none', position: 'absolute' },
  fallbackPetalOne: { height: 130, right: -20, top: -44, transform: [{ rotate: '22deg' }], width: 76 },
  fallbackPetalTwo: { height: 112, left: -24, top: 36, transform: [{ rotate: '-28deg' }], width: 72 },
  fallbackPetalThree: { bottom: -54, height: 132, right: 26, transform: [{ rotate: '48deg' }], width: 82 },
  busyImageOverlay: { backgroundColor: 'rgba(3, 28, 17, 0.08)', bottom: 0, left: 0, pointerEvents: 'none', position: 'absolute', right: 0, top: 0 },
  overlayImage: { bottom: 0, left: 0, pointerEvents: 'none', position: 'absolute', right: 0, top: 0 },
  flagChip: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderColor: 'rgba(255, 255, 255, 0.76)',
    borderRadius: radius.pill,
    borderWidth: 1,
    height: 34,
    justifyContent: 'center',
    left: spacing.sm,
    position: 'absolute',
    top: spacing.sm,
    width: 34,
  },
  flagChipNarrow: { height: 30, width: 30 },
  flagText: { fontSize: 18, lineHeight: 22 },
  flagImage: { borderRadius: radius.pill, height: 20, width: 25 },
  avatarFrame: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: radius.pill,
    borderWidth: 2,
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'absolute',
    right: spacing.sm,
    top: spacing.sm,
    width: 48,
  },
  avatarFrameNarrow: { height: 42, width: 42 },
  avatarImage: { height: '100%', width: '100%' },
  content: { flex: 1, justifyContent: 'flex-end', padding: spacing.md, paddingTop: 62 },
  contentNarrow: { padding: 11, paddingTop: 56 },
  name: { ...typography.label, color: colors.surface, fontSize: 16, fontWeight: '600', lineHeight: 19 },
  nameNarrow: { fontSize: 14, lineHeight: 17 },
  ratingRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, marginTop: 4 },
  stars: { alignItems: 'center', flexDirection: 'row', gap: 1 },
  ratingText: { ...typography.caption, color: colors.surface, fontSize: 11, fontWeight: '600', lineHeight: 14 },
  ratingTextNarrow: { fontSize: 10 },
  countryRow: { alignItems: 'center', flexDirection: 'row', gap: 3, marginTop: 2 },
  countryText: { ...typography.caption, color: 'rgba(255, 255, 255, 0.84)', flexShrink: 1, fontSize: 11, lineHeight: 14 },
  footerRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, justifyContent: 'space-between', marginTop: 6 },
  priceText: { ...typography.label, color: colors.surface, flexShrink: 1, fontSize: 12, fontWeight: '600', lineHeight: 15 },
  priceTextNarrow: { fontSize: 10, lineHeight: 13 },
  viewButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'center',
    minHeight: 32,
    paddingHorizontal: spacing.sm,
  },
  viewButtonNarrow: { minHeight: 30, paddingHorizontal: 7 },
  viewButtonText: { ...typography.label, color: colors.surface, fontSize: 11, fontWeight: '600', lineHeight: 14 },
  viewButtonTextNarrow: { fontSize: 10 },
});
