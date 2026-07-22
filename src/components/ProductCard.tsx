import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { Price } from '@/src/components/Price';
import { routes } from '@/src/constants/routes';
import { colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useCart } from '@/src/context/CartContext';
import { useFavorites } from '@/src/context/FavoritesContext';
import type { AppProduct } from '@/src/types/models';

type ProductCardProps = {
  product: AppProduct;
  width: number;
};

function ProductCardComponent({ product, width }: ProductCardProps) {
  const { addProduct } = useCart();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [justAdded, setJustAdded] = useState(false);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saved = isFavorite(product.id);
  const image = product.images[0];
  const compact = width < 180;
  const imageHeight = Math.min(188, Math.max(130, width * 0.72));
  const cardHeight = compact ? 402 : 432;
  const openProduct = () => router.push(routes.product(product.id));

  useEffect(() => () => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
  }, []);

  const handleFavoriteToggle = (event: GestureResponderEvent) => {
    event.stopPropagation();
    toggleFavorite(product.id);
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

  return (
    <View style={[styles.card, { height: cardHeight, width }]}>
      <Pressable
        accessibilityLabel={`${product.name}, ${product.isInStock ? 'in stock' : 'unavailable'}`}
        accessibilityRole="button"
        onPress={openProduct}
        style={({ pressed }) => [styles.productTarget, pressed && styles.pressed]}>
        <View style={[styles.imageWrap, { height: imageHeight }]}>
          {image ? (
            <Image
              accessibilityLabel={image.alt || product.name}
              cachePolicy="memory-disk"
              contentFit="cover"
              source={image.thumbnailUrl || image.url}
              style={styles.image}
              transition={180}
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons color={colors.primaryDark} name="flower-outline" size={34} />
            </View>
          )}
        </View>

        <View style={styles.body}>
          <View style={[styles.stockBadge, !product.isInStock && styles.stockBadgeUnavailable]}>
            <Text style={[styles.stockText, !product.isInStock && styles.stockTextUnavailable]}>
              {product.isInStock ? 'In stock' : 'Unavailable'}
            </Text>
          </View>
          <Text ellipsizeMode="tail" numberOfLines={2} style={styles.name}>
            {product.name}
          </Text>
          <View style={styles.metaBlock}>
            {product.country ? (
              <View style={styles.metaRow}>
                <Ionicons color={colors.mutedText} name="location-outline" size={13} />
                <Text numberOfLines={1} style={styles.metaText}>{product.country}</Text>
              </View>
            ) : null}
            {product.stemLength || product.pack ? (
              <View style={styles.metaRow}>
                <Ionicons color={colors.mutedText} name="resize-outline" size={13} />
                <Text numberOfLines={1} style={styles.metaText}>
                  {[product.stemLength, product.pack].filter(Boolean).join(' · ')}
                </Text>
              </View>
            ) : null}
            {product.rating > 0 ? (
              <View style={styles.metaRow}>
                <Ionicons color={colors.star} name="star" size={13} />
                <Text style={styles.metaText}>{product.rating.toFixed(1)}</Text>
              </View>
            ) : null}
          </View>
          <Price money={product.price} style={compact ? styles.compactPrice : undefined} />
        </View>
      </Pressable>

      <Pressable
        accessibilityLabel={saved ? `Remove ${product.name} from favorites` : `Add ${product.name} to favorites`}
        accessibilityRole="button"
        hitSlop={6}
        onPress={handleFavoriteToggle}
        style={({ pressed }) => [styles.favoriteButton, pressed && styles.controlPressed]}>
        <Ionicons
          color={saved ? colors.accent : colors.text}
          name={saved ? 'heart' : 'heart-outline'}
          size={20}
        />
      </Pressable>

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
          size={16}
        />
        <Text numberOfLines={1} style={styles.actionText}>
          {product.isVariable ? 'Select options' : justAdded ? 'Added' : 'Add to cart'}
        </Text>
      </Pressable>
    </View>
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
  productTarget: { flex: 1 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  imageWrap: { backgroundColor: colors.surfaceMuted, position: 'relative', width: '100%' },
  image: { height: '100%', width: '100%' },
  imagePlaceholder: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  favoriteButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderRadius: radius.pill,
    height: layout.minTouchTarget,
    justifyContent: 'center',
    position: 'absolute',
    right: spacing.sm,
    top: spacing.sm,
    width: layout.minTouchTarget,
    zIndex: 2,
  },
  stockBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoftOverlay,
    borderRadius: radius.pill,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  stockBadgeUnavailable: { backgroundColor: colors.dangerSoftOverlay },
  stockText: { ...typography.caption, color: colors.primaryDark, fontSize: 11, fontWeight: '700' },
  stockTextUnavailable: { color: colors.danger },
  body: { flex: 1, padding: spacing.md, paddingBottom: 68 },
  name: { ...typography.label, color: colors.text, fontSize: 15, lineHeight: 20, minHeight: 40 },
  metaBlock: { gap: 3, marginTop: spacing.sm, minHeight: 38 },
  metaRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  metaText: { ...typography.caption, color: colors.mutedText, flexShrink: 1, fontSize: 11 },
  compactPrice: { fontSize: 15, lineHeight: 20 },
  actionButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    bottom: spacing.md,
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
    left: spacing.md,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.sm,
    position: 'absolute',
    right: spacing.md,
    zIndex: 2,
  },
  actionText: { ...typography.label, color: colors.surface, flexShrink: 1, fontSize: 12 },
  actionDisabled: { backgroundColor: colors.mutedText, opacity: 0.56 },
  controlPressed: { opacity: 0.66, transform: [{ scale: 0.96 }] },
});
