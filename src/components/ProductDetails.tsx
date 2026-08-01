import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorState } from '@/src/components/ErrorState';
import { Price } from '@/src/components/Price';
import { VariationSelector } from '@/src/components/VariationSelector';
import { routes } from '@/src/constants/routes';
import { breakpoints, colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useCart } from '@/src/context/CartContext';
import { useFavorites } from '@/src/context/FavoritesContext';
import { useProduct } from '@/src/hooks/useProduct';
import { useProductVariations } from '@/src/hooks/useProductVariations';
import type { AppImage, AppVariationAttribute } from '@/src/types/models';
import { useI18n } from '@/src/i18n';

type ProductDetailsProps = {
  productId: number | null;
};

export function ProductDetails({ productId }: ProductDetailsProps) {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { addProduct } = useCart();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { message, product, retry, status } = useProduct(productId);
  const variationState = useProductVariations(product?.id ?? null, !!product?.isVariable);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string>>({});
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const galleryRef = useRef<FlatList<AppImage>>(null);
  const confirmationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isWide = width >= breakpoints.tablet;
  const contentWidth = Math.min(width, layout.maxContentWidth) - layout.screenGutter * 2;
  const galleryWidth = isWide ? Math.min(600, (contentWidth - spacing.xl) * 0.54) : contentWidth;
  const saved = productId ? isFavorite(productId) : false;

  useEffect(() => () => {
    if (confirmationTimerRef.current) clearTimeout(confirmationTimerRef.current);
  }, []);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(routes.catalog);
  };

  const header = (
    <View style={styles.routeHeader}>
      <Pressable
        accessibilityLabel={t('product.back')}
        accessibilityRole="button"
        onPress={goBack}
        style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
        <Ionicons color={colors.text} name="arrow-back" size={22} />
      </Pressable>
      <Text numberOfLines={1} style={styles.routeTitle}>{t('product.details')}</Text>
      <Pressable
        accessibilityLabel={saved ? t('product.removeFavorite') : t('product.addFavorite')}
        accessibilityRole="button"
        disabled={!productId}
        onPress={() => { if (productId) toggleFavorite(productId); }}
        style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
        <Ionicons color={saved ? colors.accent : colors.text} name={saved ? 'heart' : 'heart-outline'} size={22} />
      </Pressable>
    </View>
  );

  const variationAttributes = useMemo<AppVariationAttribute[]>(() => {
    if (product?.variationAttributes.length) return product.variationAttributes;
    const optionsByKey = new Map<string, Set<string>>();
    variationState.variations.forEach((variation) => {
      Object.entries(variation.selectedAttributes).forEach(([key, value]) => {
        const options = optionsByKey.get(key) ?? new Set<string>();
        options.add(value);
        optionsByKey.set(key, options);
      });
    });
    return [...optionsByKey.entries()].map(([key, options]) => ({
      key,
      name: key === 'stem-length' ? 'Stem length' : key.replace(/-/g, ' ').replace(/^./, (character) => character.toUpperCase()),
      options: [...options],
    }));
  }, [product?.variationAttributes, variationState.variations]);

  const selectedVariation = useMemo(() => {
    if (!product?.isVariable || !variationAttributes.length) return null;
    const complete = variationAttributes.every((attribute) => !!selectedAttributes[attribute.key]);
    if (!complete) return null;
    return variationState.variations.find((variation) => variationAttributes.every(
      (attribute) => variation.selectedAttributes[attribute.key] === selectedAttributes[attribute.key],
    )) ?? null;
  }, [product?.isVariable, selectedAttributes, variationAttributes, variationState.variations]);

  if (status === 'loading') {
    return (
      <View style={styles.root}>
        {header}
        <View accessibilityLabel={t('product.loading')} style={styles.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>{t('product.loading')}</Text>
        </View>
      </View>
    );
  }

  if (status === 'error' || !product) {
    return <View style={styles.root}>{header}<ErrorState message={message ?? undefined} onRetry={retry} /></View>;
  }

  const attributes = [
    { icon: 'location-outline' as const, label: 'Country', value: product.country },
    { icon: 'resize-outline' as const, label: 'Stem length', value: selectedAttributes['stem-length'] ?? product.stemLength },
    { icon: 'cube-outline' as const, label: 'Pack', value: product.pack },
    { icon: 'layers-outline' as const, label: 'Minimum order', value: product.minimumOrder },
  ].filter((item) => item.value);
  const description = product.description || product.shortDescription;
  const displayedPrice = selectedVariation?.price ?? product.price;
  const displayedInStock = selectedVariation?.isInStock ?? product.isInStock;
  const displayedPurchasable = selectedVariation?.isPurchasable ?? product.isPurchasable;
  const usefulCategories = product.categoryNames.filter((category) => category.trim().toLocaleLowerCase() !== 'main');
  const categoryLabel = usefulCategories.length ? `Category: ${usefulCategories.join(' · ')}` : null;
  const optionsComplete = !product.isVariable || variationAttributes.every((attribute) => !!selectedAttributes[attribute.key]);
  const canAdd = optionsComplete && !!(!product.isVariable || selectedVariation) && displayedInStock && displayedPurchasable;
  const actionLabel = product.isVariable
    ? selectedVariation ? 'Add selected variation' : 'Select options'
    : 'Add to cart';

  const selectOption = (key: string, value: string) => {
    setSelectedAttributes((current) => ({ ...current, [key]: value }));
    if (confirmationTimerRef.current) clearTimeout(confirmationTimerRef.current);
    setActionMessage(null);
    setValidationMessage(null);
  };

  const addCurrentProduct = () => {
    setActionMessage(null);
    if (product.isVariable && !optionsComplete) {
      setValidationMessage('Select every required option before adding this product.');
      return;
    }
    if (product.isVariable && !selectedVariation) {
      setValidationMessage('This option combination is unavailable.');
      return;
    }
    if (!displayedInStock || !displayedPurchasable) {
      setValidationMessage('This selection cannot currently be ordered.');
      return;
    }
    addProduct(product, {
      quantity,
      selectedAttributes,
      variation: selectedVariation,
    });
    setValidationMessage(null);
    setActionMessage(`${quantity} item${quantity === 1 ? '' : 's'} added to your cart.`);
    if (confirmationTimerRef.current) clearTimeout(confirmationTimerRef.current);
    confirmationTimerRef.current = setTimeout(() => {
      setActionMessage(null);
      confirmationTimerRef.current = null;
    }, 2200);
  };

  const purchasePanel = (
    <View style={[styles.purchasePanel, !isWide && styles.purchasePanelPhone]}>
      <View>
        <Text style={styles.quantityLabel}>{t('product.quantity')}</Text>
        <View style={styles.quantityControl}>
          <Pressable
            accessibilityLabel={t('product.decrease')}
            accessibilityRole="button"
            disabled={quantity === 1}
            onPress={() => setQuantity((value) => Math.max(1, value - 1))}
            style={({ pressed }) => [styles.quantityButton, quantity === 1 && styles.quantityDisabled, pressed && styles.pressed]}>
            <Ionicons color={colors.text} name="remove" size={20} />
          </Pressable>
          <Text accessibilityLabel={`Quantity ${quantity}`} style={styles.quantityValue}>{quantity}</Text>
          <Pressable
            accessibilityLabel={t('product.increase')}
            accessibilityRole="button"
            onPress={() => setQuantity((value) => value + 1)}
            style={({ pressed }) => [styles.quantityButton, pressed && styles.pressed]}>
            <Ionicons color={colors.text} name="add" size={20} />
          </Pressable>
        </View>
      </View>
      <Pressable
        accessibilityLabel={`${actionLabel} ${product.name}`}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canAdd }}
        onPress={addCurrentProduct}
        style={({ pressed }) => [styles.purchaseButton, !isWide && styles.purchaseButtonPhone, !canAdd && styles.purchaseDisabled, pressed && styles.pressed]}>
        <Ionicons color={colors.surface} name={product.isVariable ? 'options-outline' : 'bag-add-outline'} size={20} />
        <Text numberOfLines={1} style={styles.purchaseText}>{actionLabel}</Text>
      </Pressable>
    </View>
  );

  const handleImageEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setActiveImage(Math.max(0, Math.min(product.images.length - 1, Math.round(event.nativeEvent.contentOffset.x / galleryWidth))));
  };

  return (
    <View style={styles.root}>
      {header}
      <ScrollView
        contentContainerStyle={[styles.scrollContent, !isWide && styles.scrollContentPhone]}
        showsVerticalScrollIndicator={false}>
        <View style={[styles.layout, isWide && styles.layoutWide]}>
          <View style={{ width: galleryWidth }}>
            {product.images.length ? (
              <>
                <FlatList
                  data={product.images}
                  getItemLayout={(_, index) => ({ index, length: galleryWidth, offset: galleryWidth * index })}
                  horizontal
                  keyExtractor={(image) => String(image.id || image.url)}
                  onMomentumScrollEnd={handleImageEnd}
                  pagingEnabled
                  ref={galleryRef}
                  renderItem={({ item }) => (
                    <View style={[styles.imageFrame, { width: galleryWidth }]}>
                      <Image accessibilityLabel={item.alt || product.name} cachePolicy="memory-disk" contentFit="contain" source={item.url} style={styles.image} transition={220} />
                    </View>
                  )}
                  showsHorizontalScrollIndicator={false}
                />
                {product.images.length > 1 ? (
                  <View accessibilityLabel={`Image ${activeImage + 1} of ${product.images.length}`} style={styles.imageDots}>
                    {product.images.map((image, index) => (
                      <Pressable
                        accessibilityLabel={`Show product image ${index + 1}`}
                        accessibilityRole="button"
                        key={image.id || image.url}
                        onPress={() => {
                          setActiveImage(index);
                          galleryRef.current?.scrollToIndex({ animated: true, index });
                        }}
                        style={styles.imageDotTarget}>
                        <View style={[styles.imageDot, activeImage === index && styles.imageDotActive]} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </>
            ) : (
              <View style={[styles.imageFrame, styles.imageFallback, { width: galleryWidth }]}>
                <Ionicons color={colors.primaryDark} name="flower-outline" size={48} />
              </View>
            )}
          </View>

          <View style={styles.details}>
            <View style={styles.statusRow}>
              <View style={[styles.stockBadge, !displayedInStock && styles.stockBadgeUnavailable]}>
                <Text style={[styles.stockText, !displayedInStock && styles.stockTextUnavailable]}>
                  {displayedInStock ? 'In stock' : 'Unavailable'}
                </Text>
              </View>
              {categoryLabel ? <Text numberOfLines={2} style={styles.categoryText}>{categoryLabel}</Text> : null}
            </View>
            <Text style={styles.name}>{product.name}</Text>
            <Price money={displayedPrice} style={styles.price} />

            {attributes.length ? (
              <View style={styles.attributeGrid}>
                {attributes.map((attribute) => (
                  <View key={attribute.label} style={styles.attribute}>
                    <View style={styles.attributeIcon}><Ionicons color={colors.primaryDark} name={attribute.icon} size={18} /></View>
                    <View style={styles.attributeCopy}>
                      <Text style={styles.attributeLabel}>{attribute.label}</Text>
                      <Text style={styles.attributeValue}>{attribute.value}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            {product.isVariable ? (
              <VariationSelector
                attributes={variationAttributes}
                message={variationState.message}
                onRetry={variationState.retry}
                onSelect={selectOption}
                selectedAttributes={selectedAttributes}
                status={variationState.status}
                variations={variationState.variations}
              />
            ) : null}
            {isWide ? purchasePanel : null}
            {validationMessage ? <Text accessibilityRole="alert" style={styles.validationMessage}>{validationMessage}</Text> : null}
            {actionMessage ? <Text accessibilityRole="alert" style={styles.actionMessage}>{actionMessage}</Text> : null}
          </View>
        </View>

        <View style={styles.descriptionCard}>
          <Text style={styles.sectionTitle}>{t('product.about')}</Text>
          <Text style={styles.description}>{description || t('common.noResults')}</Text>
        </View>
      </ScrollView>
      {!isWide ? (
        <View style={[styles.stickyAction, { paddingBottom: Math.max(spacing.sm, insets.bottom) }]}>
          {validationMessage ? <Text accessibilityRole="alert" style={styles.stickyValidation}>{validationMessage}</Text> : null}
          {actionMessage ? <Text accessibilityRole="alert" style={styles.stickyConfirmation}>{actionMessage}</Text> : null}
          {purchasePanel}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  routeHeader: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between', minHeight: 68, paddingVertical: spacing.sm },
  routeTitle: { ...typography.h2, color: colors.text, flex: 1, textAlign: 'center' },
  headerButton: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  loading: { alignItems: 'center', flex: 1, gap: spacing.md, justifyContent: 'center' },
  loadingText: { ...typography.body, color: colors.mutedText },
  scrollContent: { paddingBottom: spacing.xxl },
  scrollContentPhone: { paddingBottom: spacing.xxl },
  layout: { gap: spacing.xl, marginTop: spacing.lg },
  layoutWide: { alignItems: 'flex-start', flexDirection: 'row' },
  imageFrame: { alignItems: 'center', aspectRatio: 1, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.xl, borderWidth: 1, justifyContent: 'center', overflow: 'hidden' },
  image: { height: '100%', width: '100%' },
  imageFallback: { backgroundColor: colors.primarySoft },
  imageDots: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginTop: spacing.sm },
  imageDotTarget: { alignItems: 'center', height: 32, justifyContent: 'center', width: 26 },
  imageDot: { backgroundColor: colors.border, borderRadius: radius.pill, height: 7, width: 7 },
  imageDotActive: { backgroundColor: colors.primaryDark, width: 18 },
  details: { flex: 1, minWidth: 0 },
  statusRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' },
  stockBadge: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  stockBadgeUnavailable: { backgroundColor: colors.dangerSoft },
  stockText: { ...typography.caption, color: colors.primaryDark, fontWeight: '700' },
  stockTextUnavailable: { color: colors.danger },
  categoryText: { ...typography.caption, color: colors.mutedText, flex: 1, textAlign: 'right' },
  name: { ...typography.display, color: colors.text, marginTop: spacing.lg },
  price: { fontSize: 26, lineHeight: 32, marginTop: spacing.md },
  attributeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xl },
  attribute: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flexBasis: 190, flexDirection: 'row', flexGrow: 1, gap: spacing.sm, minHeight: 64, padding: spacing.md },
  attributeIcon: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.sm, height: 36, justifyContent: 'center', width: 36 },
  attributeCopy: { flex: 1 },
  attributeLabel: { ...typography.caption, color: colors.mutedText },
  attributeValue: { ...typography.label, color: colors.text, marginTop: 2 },
  purchasePanel: { alignItems: 'flex-end', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, flexDirection: 'row', gap: spacing.lg, justifyContent: 'space-between', marginTop: spacing.xl, padding: spacing.lg, ...shadows.card },
  purchasePanelPhone: {
    borderWidth: 0,
    marginTop: 0,
    padding: 0,
    ...Platform.select({
      web: { boxShadow: 'none' },
      default: { elevation: 0, shadowOpacity: 0 },
    }),
  },
  quantityLabel: { ...typography.caption, color: colors.mutedText, marginBottom: spacing.xs },
  quantityControl: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', overflow: 'hidden' },
  quantityButton: { alignItems: 'center', height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  quantityDisabled: { opacity: 0.36 },
  quantityValue: { ...typography.label, color: colors.text, minWidth: 34, textAlign: 'center' },
  purchaseButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, flex: 1, flexDirection: 'row', gap: spacing.sm, justifyContent: 'center', minHeight: 50, paddingHorizontal: spacing.lg },
  purchaseButtonPhone: { gap: spacing.xs, paddingHorizontal: spacing.sm },
  purchaseDisabled: { backgroundColor: colors.mutedText, opacity: 0.56 },
  purchaseText: { ...typography.label, color: colors.surface, flexShrink: 1 },
  validationMessage: { ...typography.caption, color: colors.danger, marginTop: spacing.sm, textAlign: 'right' },
  actionMessage: { ...typography.caption, color: colors.primaryDark, marginTop: spacing.sm, textAlign: 'right' },
  descriptionCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.xl, padding: spacing.xl },
  sectionTitle: { ...typography.h2, color: colors.text },
  description: { ...typography.body, color: colors.mutedText, marginTop: spacing.md },
  stickyAction: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1, paddingBottom: spacing.sm, paddingHorizontal: spacing.sm, paddingTop: spacing.sm },
  stickyValidation: { ...typography.caption, color: colors.danger, marginBottom: spacing.xs, textAlign: 'center' },
  stickyConfirmation: { ...typography.caption, color: colors.primaryDark, marginBottom: spacing.xs, textAlign: 'center' },
  pressed: { opacity: 0.68, transform: [{ scale: 0.97 }] },
});
