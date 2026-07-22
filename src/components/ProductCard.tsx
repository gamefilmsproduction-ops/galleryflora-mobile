import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';

import { Price } from '@/src/components/Price';
import { routes } from '@/src/constants/routes';
import { colors, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useCart } from '@/src/context/CartContext';
import { useFavorites } from '@/src/context/FavoritesContext';
import { useProductSupplier } from '@/src/hooks/useProductSupplier';
import type { AppProduct } from '@/src/types/models';
import { countryToFlag } from '@/src/utils/countryFlag';

type ProductCardProps = {
  entranceIndex?: number;
  product: AppProduct;
  width: number;
};

type StarName = 'star' | 'star-half' | 'star-outline';
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

function starName(rating: number, index: number): StarName {
  const fill = rating - index;
  if (fill >= 0.75) return 'star';
  if (fill >= 0.25) return 'star-half';
  return 'star-outline';
}

function ProductCardComponent({ entranceIndex = 0, product, width }: ProductCardProps) {
  const { addProduct } = useCart();
  const { isFavorite, toggleFavorite } = useFavorites();
  const supplierSnapshot = useProductSupplier(product.id);
  const [justAdded, setJustAdded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [hovered, setHovered] = useState(false);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [entranceOpacity] = useState(() => new Animated.Value(1));
  const [entranceTranslateY] = useState(() => new Animated.Value(0));
  const [interactionScale] = useState(() => new Animated.Value(1));
  const [heartScale] = useState(() => new Animated.Value(1));
  const saved = isFavorite(product.id);
  const image = product.images[0];
  const isNarrow = width < 220;
  const compact = width < 330;
  const cardHeight = isNarrow ? 420 : width < 620 ? 244 : 252;
  const imageWidth = isNarrow ? width : Math.min(190, Math.round(width * (compact ? 0.4 : 0.42)));
  const imageHeight = isNarrow ? Math.min(180, Math.max(156, Math.round(width * 1.04))) : undefined;
  const supplier = supplierSnapshot.supplier;
  const openProduct = () => router.push(routes.product(product.id));

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    entranceOpacity.stopAnimation();
    entranceTranslateY.stopAnimation();
    if (reduceMotion) {
      entranceOpacity.setValue(1);
      entranceTranslateY.setValue(0);
      return;
    }
    entranceOpacity.setValue(0);
    entranceTranslateY.setValue(10);
    Animated.parallel([
      Animated.timing(entranceOpacity, {
        delay: Math.min(entranceIndex, 8) * 36,
        duration: 260,
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(entranceTranslateY, {
        delay: Math.min(entranceIndex, 8) * 36,
        damping: 18,
        mass: 0.75,
        stiffness: 170,
        toValue: 0,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();
  }, [entranceIndex, entranceOpacity, entranceTranslateY, product.id, reduceMotion]);

  useEffect(() => () => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    entranceOpacity.stopAnimation();
    entranceTranslateY.stopAnimation();
    interactionScale.stopAnimation();
    heartScale.stopAnimation();
  }, [entranceOpacity, entranceTranslateY, heartScale, interactionScale]);

  const animateScale = (toValue: number) => {
    if (reduceMotion) {
      interactionScale.setValue(toValue);
      return;
    }
    Animated.spring(interactionScale, {
      damping: 18,
      mass: 0.6,
      stiffness: 260,
      toValue,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  const handleHover = (isHovered: boolean) => {
    if (Platform.OS !== 'web') return;
    setHovered(isHovered);
  };

  const handleFavoriteToggle = (event: GestureResponderEvent) => {
    event.stopPropagation();
    toggleFavorite(product.id);
    if (reduceMotion) return;
    heartScale.setValue(0.9);
    Animated.sequence([
      Animated.spring(heartScale, { damping: 10, stiffness: 320, toValue: 1.16, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.spring(heartScale, { damping: 14, stiffness: 240, toValue: 1, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  };

  const handleProductAction = (event: GestureResponderEvent) => {
    event.stopPropagation();
    if (product.isVariable) openProduct();
    else {
      addProduct(product);
      setJustAdded(true);
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = setTimeout(() => {
        setJustAdded(false);
        feedbackTimerRef.current = null;
      }, 1600);
    }
  };

  const openSupplier = (event: GestureResponderEvent) => {
    event.stopPropagation();
    if (!supplier) return;
    router.push({ pathname: '/supplier/[id]', params: { id: String(supplier.id) } });
  };

  return (
    <Animated.View
      style={[
        styles.card,
        hovered && styles.cardHovered,
        {
          height: cardHeight,
          opacity: entranceOpacity,
          transform: [
            { translateY: entranceTranslateY },
            { translateY: hovered ? -2 : 0 },
            { scale: interactionScale },
          ],
          width,
        },
      ]}>
      <View style={[styles.productLayout, isNarrow && styles.productLayoutNarrow]}>
        <Pressable
          accessibilityLabel={`Open ${product.name}`}
          accessibilityRole="button"
          onHoverIn={() => handleHover(true)}
          onHoverOut={() => handleHover(false)}
          onPress={openProduct}
          onPressIn={() => animateScale(0.985)}
          onPressOut={() => animateScale(1)}
          style={[styles.imageWrap, isNarrow ? { height: imageHeight, width: '100%' } : { width: imageWidth }]}>
          {image && !imageFailed ? (
            <View style={styles.imageAnimated}>
              <Image
                accessibilityLabel={image.alt || product.name}
                cachePolicy="memory-disk"
                contentFit="cover"
                contentPosition="center"
                onError={() => setImageFailed(true)}
                source={image.url}
                style={styles.image}
                transition={reduceMotion ? 0 : 180}
              />
            </View>
          ) : (
            <View accessibilityLabel={`${product.name} image unavailable`} style={styles.imagePlaceholder}>
              <Ionicons color={colors.primaryDark} name="flower-outline" size={34} />
            </View>
          )}
        </Pressable>

        <View style={[styles.body, isNarrow && styles.bodyNarrow]}>
          <Pressable
            accessibilityLabel={`${product.name}, ${product.isInStock ? 'in stock' : 'unavailable'}`}
            accessibilityRole="button"
            onHoverIn={() => handleHover(true)}
            onHoverOut={() => handleHover(false)}
            onPress={openProduct}
            onPressIn={() => animateScale(0.985)}
            onPressOut={() => animateScale(1)}>
          <Text ellipsizeMode="tail" numberOfLines={2} style={[styles.name, compact && styles.nameCompact]}>
            {product.name}
          </Text>

          <View accessibilityLabel={`${product.rating.toFixed(1)} out of 5 stars, ${product.reviewCount} reviews`} style={styles.ratingRow}>
            <View style={styles.stars}>
              {[0, 1, 2, 3, 4].map((index) => (
                <Ionicons color={colors.star} key={index} name={starName(product.rating, index)} size={compact ? 10 : 11} />
              ))}
            </View>
            <Text numberOfLines={1} style={styles.ratingText}>{product.rating.toFixed(1)} ({product.reviewCount})</Text>
          </View>

          {product.country ? (
            <View style={styles.metaRow}>
              <Text accessibilityLabel={`${product.country} flag`} style={styles.flag}>{countryToFlag(product.country)}</Text>
              <Text numberOfLines={1} style={styles.metaText}>{product.country}</Text>
            </View>
          ) : null}

          {product.stemLength ? (
            <View style={styles.metaRow}>
              <Ionicons color={colors.mutedText} name="resize-outline" size={12} />
              <Text numberOfLines={1} style={styles.metaText}>Stem: {product.stemLength}</Text>
            </View>
          ) : null}

          {product.pack || product.minimumOrder ? (
              <View style={[styles.metaRow, isNarrow && styles.metaRowNarrow]}>
                <Ionicons color={colors.mutedText} name="cube-outline" size={12} />
                <Text numberOfLines={isNarrow ? 2 : 1} style={styles.metaText}>
                {[product.pack ? `Pack: ${product.pack}` : null, product.minimumOrder ? `Min: ${product.minimumOrder}` : null].filter(Boolean).join(' · ')}
              </Text>
            </View>
          ) : null}

          <View style={styles.stockRow}>
            <View style={[styles.stockDot, !product.isInStock && styles.stockDotUnavailable]} />
            <Text numberOfLines={1} style={[styles.stockText, !product.isInStock && styles.stockTextUnavailable]}>
              Available: {product.isInStock ? 'In stock' : 'Unavailable'}
            </Text>
          </View>

          <Price money={product.price} style={styles.price} />
          </Pressable>

          <View style={styles.supplierSlot}>
            {supplier ? (
              <Pressable
                accessibilityLabel={`Open supplier ${supplier.name}`}
                accessibilityRole="link"
                onPress={openSupplier}
                style={({ pressed }) => [styles.supplierRow, pressed && styles.supplierPressed]}>
                <View style={styles.supplierAvatar}>
                  {supplier.avatarUrl ? (
                    <Image
                      accessibilityLabel={`${supplier.name} logo`}
                      cachePolicy="memory-disk"
                      contentFit="cover"
                      source={supplier.avatarUrl}
                      style={styles.image}
                      transition={reduceMotion ? 0 : 140}
                    />
                  ) : (
                    <Ionicons color={colors.primaryDark} name="storefront-outline" size={14} />
                  )}
                </View>
                <Text ellipsizeMode="tail" numberOfLines={1} style={styles.supplierName}>{supplier.name}</Text>
                {supplier.trusted ? <Ionicons accessibilityLabel="Trusted supplier" color={colors.primaryDark} name="shield-checkmark" size={13} /> : null}
                {!supplier.trusted && supplier.featured ? <Ionicons accessibilityLabel="Featured supplier" color={colors.primaryDark} name="sparkles" size={13} /> : null}
              </Pressable>
            ) : supplierSnapshot.status === 'loading' ? (
              <View accessibilityLabel="Loading supplier" style={styles.supplierLoading}>
                <View style={styles.supplierLoadingAvatar} />
                <View style={styles.supplierLoadingLine} />
              </View>
            ) : null}
          </View>

          <Pressable
            accessibilityLabel={product.isVariable ? `Select options for ${product.name}` : justAdded ? `${product.name} added to cart` : `Add ${product.name} to cart`}
            accessibilityRole="button"
            disabled={!product.isPurchasable || !product.isInStock}
            onPress={handleProductAction}
            style={({ pressed }) => [
              styles.actionButton,
              (!product.isPurchasable || !product.isInStock) && styles.actionDisabled,
              pressed && styles.controlPressed,
            ]}>
            <Ionicons
              color={colors.surface}
              name={product.isVariable ? 'options-outline' : justAdded ? 'checkmark-circle-outline' : 'bag-add-outline'}
              size={15}
            />
            <Text numberOfLines={1} style={styles.actionText}>
              {product.isVariable ? 'Select options' : justAdded ? 'Added' : 'Add to cart'}
            </Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        accessibilityLabel={saved ? `Remove ${product.name} from favorites` : `Add ${product.name} to favorites`}
        accessibilityRole="button"
        hitSlop={6}
        onPress={handleFavoriteToggle}
        style={({ pressed }) => [
          styles.favoriteButton,
          isNarrow ? { right: spacing.sm } : { left: imageWidth - 42 },
          pressed && styles.controlPressed,
        ]}>
        <Animated.View style={{ transform: [{ scale: heartScale }] }}>
          <Ionicons color={saved ? colors.accent : colors.text} name={saved ? 'heart' : 'heart-outline'} size={19} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

export const ProductCard = memo(ProductCardComponent);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadows.card,
  },
  cardHovered: Platform.select({
    web: { boxShadow: '0 14px 34px rgba(23, 32, 28, 0.13)' },
    default: {},
  }),
  productLayout: { flex: 1, flexDirection: 'row' },
  productLayoutNarrow: { flexDirection: 'column' },
  imageWrap: { backgroundColor: '#F7F3EE', height: '100%', overflow: 'hidden' },
  imageAnimated: { height: '100%', width: '100%' },
  image: { height: '100%', width: '100%' },
  imagePlaceholder: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  body: { flex: 1, padding: spacing.sm },
  bodyNarrow: { padding: 7 },
  name: { ...typography.label, color: colors.text, fontSize: 14, fontWeight: '600', lineHeight: 17, minHeight: 34, paddingRight: 2 },
  nameCompact: { fontSize: 13, lineHeight: 16, minHeight: 32 },
  ratingRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, marginTop: 3 },
  stars: { alignItems: 'center', flexDirection: 'row', gap: 1 },
  ratingText: { ...typography.caption, color: colors.mutedText, flexShrink: 1, fontSize: 10, lineHeight: 13 },
  metaRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, marginTop: 2, minHeight: 14 },
  metaRowNarrow: { alignItems: 'flex-start', minHeight: 25 },
  metaText: { ...typography.caption, color: colors.mutedText, flex: 1, fontSize: 10, lineHeight: 13 },
  flag: { fontSize: 12, lineHeight: 14 },
  stockRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, marginTop: 2, minHeight: 14 },
  stockDot: { backgroundColor: colors.primary, borderRadius: radius.pill, height: 6, width: 6 },
  stockDotUnavailable: { backgroundColor: colors.danger },
  stockText: { ...typography.caption, color: colors.primaryDark, flexShrink: 1, fontSize: 10, lineHeight: 13 },
  stockTextUnavailable: { color: colors.danger },
  price: { fontSize: 16, fontWeight: '700', lineHeight: 20, marginTop: 3 },
  supplierSlot: { justifyContent: 'center', marginTop: 7, minHeight: 26 },
  supplierRow: { alignItems: 'center', alignSelf: 'stretch', flexDirection: 'row', gap: 5, minHeight: 26 },
  supplierPressed: { opacity: 0.62, transform: [{ translateY: -1 }] },
  supplierAvatar: { alignItems: 'center', backgroundColor: colors.primarySoft, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, height: 23, justifyContent: 'center', overflow: 'hidden', width: 23 },
  supplierName: { ...typography.caption, color: colors.text, flex: 1, fontSize: 10, fontWeight: '600', lineHeight: 13 },
  supplierLoading: { alignItems: 'center', flexDirection: 'row', gap: 6, minHeight: 26 },
  supplierLoadingAvatar: { backgroundColor: colors.skeleton, borderRadius: radius.pill, height: 22, width: 22 },
  supplierLoadingLine: { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, height: 8, width: '55%' },
  actionButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', marginTop: 'auto', minHeight: 34, paddingHorizontal: spacing.sm },
  actionText: { ...typography.label, color: colors.surface, flexShrink: 1, fontSize: 11, fontWeight: '600', lineHeight: 14 },
  actionDisabled: { backgroundColor: colors.mutedText, opacity: 0.56 },
  favoriteButton: { alignItems: 'center', backgroundColor: colors.surfaceOverlay, borderRadius: radius.pill, height: 34, justifyContent: 'center', position: 'absolute', top: spacing.sm, width: 34, zIndex: 3 },
  controlPressed: { opacity: 0.68, transform: [{ scale: 0.96 }] },
});
