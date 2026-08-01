import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type PointerEvent,
} from 'react-native';

import { getSupplierProducts, type AppSupplier } from '@/src/api/suppliers';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SupplierCard } from '@/src/components/SupplierCard';
import { colors, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useSuppliers } from '@/src/hooks/useSuppliers';
import { useI18n } from '@/src/i18n';

type PopularSuppliersProps = {
  cardWidth: number;
  onViewAll: () => void;
};

type WebWheelEvent = {
  deltaX?: number;
  deltaY?: number;
  nativeEvent?: { deltaX?: number; deltaY?: number };
  preventDefault?: () => void;
};

type PointerCaptureTarget = {
  releasePointerCapture?: (pointerId: number) => void;
  setPointerCapture?: (pointerId: number) => void;
};

const ITEM_GAP = spacing.md;
const DRAG_THRESHOLD = 7;
const AUTO_SCROLL_DELAY_MS = 5_200;
const SUPPLIER_PAGE_SIZE = 100;

function countryFlag(countryCode: string | null) {
  const normalized = countryCode?.trim().toUpperCase();
  return normalized && /^[A-Z]{2}$/.test(normalized)
    ? String.fromCodePoint(...[...normalized].map((letter) => 127397 + letter.charCodeAt(0)))
    : null;
}

type MarketplaceSupplierCardProps = {
  entranceIndex: number;
  productImages: string[];
  supplier: AppSupplier;
  width: number;
};

function MarketplaceSupplierCard({ entranceIndex, productImages, supplier, width }: MarketplaceSupplierCardProps) {
  const { t } = useI18n();
  const images = [productImages[0], productImages[1], productImages[2]];
  const location = supplier.countryName ?? supplier.location ?? t('product.countryUnavailable');
  const flag = countryFlag(supplier.countryCode);
  const openSupplier = () => router.push({ pathname: '/supplier/[id]', params: { id: String(supplier.id) } });

  return (
    <Pressable
      accessibilityHint="Opens this supplier profile and its real products"
      accessibilityLabel={`${t('home.viewStore')} ${supplier.name}, ${supplier.rating?.toFixed(1) ?? '0.0'} rating from ${supplier.reviewCount} reviews, ${location}`}
      accessibilityRole="button"
      onPress={openSupplier}
      style={({ pressed }) => [styles.marketplaceCard, { width }, pressed && styles.marketplacePressed]}>
      <View style={styles.marketplaceMedia}>
        <View style={styles.marketplaceMainImage}>
          {images[0] ? <Image accessibilityLabel={`${supplier.name} product image`} contentFit="cover" source={images[0]} style={styles.marketplaceImage} transition={180} /> : <Ionicons color={colors.primaryDark} name="flower-outline" size={42} />}
        </View>
        <View style={styles.marketplaceSideImages}>
          {images.slice(1).map((image, index) => (
            <View key={`${supplier.id}-supplier-image-${index}`} style={[styles.marketplaceSideImage, index === 0 && styles.marketplaceSideDivider]}>
              {image ? <Image accessibilityLabel={`${supplier.name} product image ${index + 2}`} contentFit="cover" source={image} style={styles.marketplaceImage} transition={180} /> : <Ionicons color={colors.primaryDark} name="flower-outline" size={24} />}
            </View>
          ))}
        </View>
        <View style={styles.marketplaceFlagBadge}>
          {flag ? <Text accessibilityLabel={location} style={styles.marketplaceFlag}>{flag}</Text> : <Ionicons color={colors.primaryDark} name="globe-outline" size={17} />}
        </View>
        <View style={styles.marketplaceLogoBadge}>
          {supplier.avatarUrl ? <Image accessibilityLabel={`${supplier.name} logo`} contentFit="cover" source={supplier.avatarUrl} style={styles.marketplaceLogo} transition={180} /> : <Ionicons color={colors.primaryDark} name="storefront-outline" size={20} />}
        </View>
      </View>
      <View style={styles.marketplaceInfo}>
        <Text numberOfLines={1} style={styles.marketplaceName}>{supplier.name}</Text>
        <View style={styles.marketplaceRating}>
          <Ionicons color={colors.star} name="star" size={15} />
          <Text style={styles.marketplaceRatingValue}>{(supplier.rating ?? 0).toFixed(1)}</Text>
          <Text style={styles.marketplaceReviews}>({supplier.reviewCount})</Text>
        </View>
        <View style={styles.marketplaceLocation}>
          <Ionicons color={colors.mutedText} name="location-outline" size={14} />
          <Text numberOfLines={1} style={styles.marketplaceLocationText}>{location}</Text>
        </View>
        <View style={styles.marketplaceFooter}>
          <Text style={styles.marketplacePrice}>{t('supplier.priceOnRequest')}</Text>
          <View style={styles.marketplaceStoreButton}>
            <Text style={styles.marketplaceStoreButtonText}>{t('home.viewStore')}</Text>
            <Ionicons color={colors.surface} name="arrow-forward" size={13} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

export function PopularSuppliers({ cardWidth, onViewAll }: PopularSuppliersProps) {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const { message, retry, status, suppliers } = useSuppliers({ loadAll: true, perPage: SUPPLIER_PAGE_SIZE });
  const [supplierProductImages, setSupplierProductImages] = useState<Record<number, string[]>>({});
  const listRef = useRef<FlatList<AppSupplier>>(null);
  const offsetRef = useRef(0);
  const contentWidthRef = useRef(0);
  const viewportWidthRef = useRef(0);
  const maxOffsetRef = useRef(0);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const dragMovedRef = useRef(false);
  const draggingRef = useRef(false);
  const capturedRef = useRef(false);
  const currentIndexRef = useRef(0);
  const autoScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleAutoScrollRef = useRef<() => void>(() => undefined);
  const initializedSupplierCountRef = useRef(0);
  const stride = cardWidth + ITEM_GAP;
  const showArrows = Platform.OS === 'web' || width >= 768;
  const displaySuppliers = useMemo(() => suppliers.map((supplier) => {
    const productImages = supplierProductImages[supplier.id];
    return productImages?.length ? { ...supplier, images: productImages } : supplier;
  }), [supplierProductImages, suppliers]);
  const canLoop = displaySuppliers.length > 1;
  const carouselSuppliers = useMemo(
    () => (canLoop ? [...displaySuppliers, ...displaySuppliers, ...displaySuppliers] : displaySuppliers),
    [canLoop, displaySuppliers],
  );

  useEffect(() => {
    if (!suppliers.length) return undefined;
    const controller = new AbortController();
    let cancelled = false;

    async function loadSupplierProductImages() {
      const nextImages: Record<number, string[]> = {};
      const batchSize = 6;

      for (let start = 0; start < suppliers.length; start += batchSize) {
        const batch = suppliers.slice(start, start + batchSize);
        const results = await Promise.all(batch.map(async (supplier) => {
          try {
            const response = await getSupplierProducts(supplier.id, 1, 3, controller.signal);
            const images = response.items
              .map((product) => product.imageUrl)
              .filter((image): image is string => Boolean(image))
              .slice(0, 3);
            return images.length ? ([supplier.id, images] as const) : null;
          } catch {
            return null;
          }
        }));

        if (cancelled || controller.signal.aborted) return;
        results.forEach((result) => {
          if (result) nextImages[result[0]] = result[1];
        });
        setSupplierProductImages((current) => ({ ...current, ...nextImages }));
      }
    }

    void loadSupplierProductImages();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [suppliers]);

  const clearAutoScroll = useCallback(() => {
    if (!autoScrollTimerRef.current) return;
    clearTimeout(autoScrollTimerRef.current);
    autoScrollTimerRef.current = null;
  }, []);

  const updateScrollState = useCallback((offset: number) => {
    const maxOffset = Math.max(0, contentWidthRef.current - viewportWidthRef.current);
    const nextOffset = Math.max(0, Math.min(offset, maxOffset));
    maxOffsetRef.current = maxOffset;
    offsetRef.current = nextOffset;
  }, []);

  const scrollTo = useCallback((offset: number, animated: boolean) => {
    const nextOffset = Math.max(0, Math.min(offset, maxOffsetRef.current));
    try {
      listRef.current?.scrollToOffset({ animated, offset: nextOffset });
      if (!animated) updateScrollState(nextOffset);
    } catch {
      requestAnimationFrame(() => listRef.current?.scrollToOffset({ animated: false, offset: nextOffset }));
    }
  }, [updateScrollState]);

  const scrollToIndex = useCallback((index: number, animated: boolean) => {
    if (!carouselSuppliers.length) return;
    const nextIndex = Math.max(0, Math.min(index, carouselSuppliers.length - 1));
    try {
      listRef.current?.scrollToIndex({ animated, index: nextIndex });
      currentIndexRef.current = nextIndex;
      if (!animated) updateScrollState(nextIndex * stride);
    } catch {
      scrollTo(nextIndex * stride, false);
      currentIndexRef.current = nextIndex;
    }
  }, [carouselSuppliers.length, scrollTo, stride, updateScrollState]);

  const recenterLoop = useCallback((index: number) => {
    if (!canLoop || index >= displaySuppliers.length && index < displaySuppliers.length * 2) return;
    const supplierIndex = ((index % displaySuppliers.length) + displaySuppliers.length) % displaySuppliers.length;
    requestAnimationFrame(() => scrollToIndex(displaySuppliers.length + supplierIndex, false));
  }, [canLoop, displaySuppliers.length, scrollToIndex]);

  const scrollByCard = useCallback((direction: -1 | 1) => {
    scrollToIndex(currentIndexRef.current + direction, true);
  }, [scrollToIndex]);

  const scheduleAutoScroll = useCallback(() => {
    clearAutoScroll();
    if (!canLoop) return;
    autoScrollTimerRef.current = setTimeout(() => {
      if (!draggingRef.current) scrollByCard(1);
      scheduleAutoScrollRef.current();
    }, AUTO_SCROLL_DELAY_MS);
  }, [canLoop, clearAutoScroll, scrollByCard]);

  useEffect(() => {
    scheduleAutoScrollRef.current = scheduleAutoScroll;
  }, [scheduleAutoScroll]);

  useEffect(() => {
    scheduleAutoScroll();
    return clearAutoScroll;
  }, [clearAutoScroll, scheduleAutoScroll]);

  useEffect(() => {
    if (initializedSupplierCountRef.current === displaySuppliers.length || !displaySuppliers.length) return;
    initializedSupplierCountRef.current = displaySuppliers.length;
    requestAnimationFrame(() => scrollToIndex(canLoop ? displaySuppliers.length : 0, false));
  }, [canLoop, displaySuppliers.length, scrollToIndex]);

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    contentWidthRef.current = event.nativeEvent.contentSize.width;
    viewportWidthRef.current = event.nativeEvent.layoutMeasurement.width;
    updateScrollState(event.nativeEvent.contentOffset.x);
  }, [updateScrollState]);

  const handleMomentumScrollEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    handleScroll(event);
    const index = Math.round(event.nativeEvent.contentOffset.x / stride);
    currentIndexRef.current = index;
    recenterLoop(index);
    scheduleAutoScroll();
  }, [handleScroll, recenterLoop, scheduleAutoScroll, stride]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    viewportWidthRef.current = event.nativeEvent.layout.width;
    updateScrollState(offsetRef.current);
  }, [updateScrollState]);

  const handleWheel = useCallback((event: WebWheelEvent) => {
    const nativeEvent = event.nativeEvent ?? event;
    const deltaX = nativeEvent.deltaX ?? 0;
    const deltaY = nativeEvent.deltaY ?? 0;
    const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
    if (!delta || maxOffsetRef.current <= 0) return;
    event.preventDefault?.();
    clearAutoScroll();
    scrollTo(offsetRef.current + delta, false);
    scheduleAutoScroll();
  }, [clearAutoScroll, scheduleAutoScroll, scrollTo]);

  const handlePointerDown = useCallback((event: PointerEvent) => {
    if (Platform.OS !== 'web' || event.nativeEvent.pointerType !== 'mouse' || event.nativeEvent.button !== 0) return;
    draggingRef.current = true;
    clearAutoScroll();
    dragMovedRef.current = false;
    capturedRef.current = false;
    dragStartXRef.current = event.nativeEvent.pageX;
    dragStartOffsetRef.current = offsetRef.current;
  }, [clearAutoScroll]);

  const handlePointerMove = useCallback((event: PointerEvent) => {
    if (!draggingRef.current) return;
    const delta = event.nativeEvent.pageX - dragStartXRef.current;
    if (!dragMovedRef.current && Math.abs(delta) >= DRAG_THRESHOLD) {
      dragMovedRef.current = true;
      (event.currentTarget as unknown as PointerCaptureTarget).setPointerCapture?.(event.nativeEvent.pointerId);
      capturedRef.current = true;
    }
    if (!dragMovedRef.current) return;
    event.preventDefault();
    scrollTo(dragStartOffsetRef.current - delta, false);
  }, [scrollTo]);

  const finishPointerDrag = useCallback((event: PointerEvent) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (capturedRef.current) {
      (event.currentTarget as unknown as PointerCaptureTarget).releasePointerCapture?.(event.nativeEvent.pointerId);
      capturedRef.current = false;
    }
    if (!dragMovedRef.current) {
      scheduleAutoScroll();
      return;
    }
    event.preventDefault();
    scrollTo(Math.round(offsetRef.current / stride) * stride, true);
    scheduleAutoScroll();
  }, [scheduleAutoScroll, scrollTo, stride]);

  const arrows = showArrows ? (
    <View accessibilityRole="toolbar" style={styles.arrows}>
      <Pressable
        accessibilityLabel={`${t('nav.previous')} ${t('home.popularSuppliers')}`}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canLoop }}
        disabled={!canLoop}
        onPress={() => {
          clearAutoScroll();
          scrollByCard(-1);
          scheduleAutoScroll();
        }}
        style={({ pressed }) => [styles.arrow, !canLoop && styles.disabled, pressed && styles.pressed]}>
        <Ionicons color={colors.text} name="chevron-back" size={17} />
      </Pressable>
      <Pressable
        accessibilityLabel={`${t('nav.next')} ${t('home.popularSuppliers')}`}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canLoop }}
        disabled={!canLoop}
        onPress={() => {
          clearAutoScroll();
          scrollByCard(1);
          scheduleAutoScroll();
        }}
        style={({ pressed }) => [styles.arrow, !canLoop && styles.disabled, pressed && styles.pressed]}>
        <Ionicons color={colors.text} name="chevron-forward" size={17} />
      </Pressable>
    </View>
  ) : null;

  return (
    <View style={styles.root}>
      <SectionHeader
        accessory={arrows}
        actionLabel={t('home.viewAll')}
        onAction={onViewAll}
        subtitle={t('home.verifiedGrowers')}
        title={t('home.popularSuppliers')}
      />

      {status === 'loading' ? (
        <View accessibilityLabel={t('home.popularSuppliers')} style={styles.skeletonRow}>
          {[0, 1].map((item) => <View key={item} style={[styles.skeleton, { width: cardWidth }]} />)}
        </View>
      ) : null}

      {status === 'error' ? (
        <View style={styles.notice}>
          <Ionicons color={colors.mutedText} name="cloud-offline-outline" size={22} />
          <View style={styles.noticeCopy}>
            <Text style={styles.noticeTitle}>{t('common.apiUnavailable')}</Text>
            <Text numberOfLines={2} style={styles.noticeText}>{message}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={retry} style={({ pressed }) => [styles.retry, pressed && styles.pressed]}>
            <Text style={styles.retryText}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      ) : null}

      {status === 'empty' ? (
        <View style={styles.notice}>
          <Ionicons color={colors.primaryDark} name="storefront-outline" size={22} />
          <Text style={styles.noticeText}>{t('supplier.available')}</Text>
        </View>
      ) : null}

      {status === 'success' ? (
        <View
          {...(Platform.OS === 'web' ? { onWheel: handleWheel } : {})}
          {...(Platform.OS === 'web' ? {
            onPointerCancel: finishPointerDrag,
            onPointerDown: handlePointerDown,
            onPointerMove: handlePointerMove,
            onPointerUp: finishPointerDrag,
          } : {})}
          onLayout={handleLayout}
          style={styles.viewport}>
          <FlatList
            contentContainerStyle={styles.content}
            data={carouselSuppliers}
            decelerationRate="normal"
            disableIntervalMomentum
            getItemLayout={(_, index) => ({ index, length: stride, offset: stride * index })}
            horizontal
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            keyExtractor={(supplier, index) => `${supplier.id}-${index}`}
            onContentSizeChange={(contentWidth) => {
              contentWidthRef.current = contentWidth;
              updateScrollState(offsetRef.current);
            }}
            onMomentumScrollBegin={clearAutoScroll}
            onMomentumScrollEnd={handleMomentumScrollEnd}
            onScroll={handleScroll}
            onScrollBeginDrag={clearAutoScroll}
            ref={listRef}
            renderItem={({ index, item }) => {
              const productImages = supplierProductImages[item.id];
              return productImages?.length ? (
                <MarketplaceSupplierCard
                  entranceIndex={index % Math.max(displaySuppliers.length, 1)}
                  productImages={productImages}
                  supplier={item}
                  width={cardWidth}
                />
              ) : (
                <SupplierCard compact entranceIndex={index % Math.max(displaySuppliers.length, 1)} supplier={item} width={cardWidth} />
              );
            }}
            scrollEventThrottle={16}
            showsHorizontalScrollIndicator={false}
            snapToAlignment="start"
            snapToInterval={stride}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { minWidth: 0, width: '100%' },
  marketplaceCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 18, borderWidth: 1, overflow: 'hidden', ...shadows.card },
  marketplacePressed: { opacity: 0.94, transform: [{ scale: 0.985 }] },
  marketplaceMedia: { backgroundColor: colors.primarySoft, flexDirection: 'row', height: 220, overflow: 'hidden', position: 'relative' },
  marketplaceMainImage: { alignItems: 'center', backgroundColor: '#dfece5', borderRightColor: colors.surface, borderRightWidth: 2, flex: 2.3, justifyContent: 'center', minWidth: 0, overflow: 'hidden' },
  marketplaceSideImages: { flex: 1, minWidth: 0 },
  marketplaceSideImage: { alignItems: 'center', backgroundColor: '#dfece5', flex: 1, justifyContent: 'center', minHeight: 0, overflow: 'hidden' },
  marketplaceSideDivider: { borderBottomColor: colors.surface, borderBottomWidth: 2 },
  marketplaceImage: { height: '100%', width: '100%' },
  marketplaceFlagBadge: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 22, borderWidth: 1, height: 38, justifyContent: 'center', left: spacing.md, position: 'absolute', top: spacing.md, width: 38 },
  marketplaceFlag: { fontSize: 19 },
  marketplaceLogoBadge: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 22, borderWidth: 1, height: 44, justifyContent: 'center', position: 'absolute', right: spacing.md, top: spacing.md, width: 44 },
  marketplaceLogo: { borderRadius: 18, height: 36, width: 36 },
  marketplaceInfo: { gap: spacing.xs, minHeight: 126, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  marketplaceName: { ...typography.label, color: colors.text, fontSize: 17 },
  marketplaceRating: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  marketplaceRatingValue: { ...typography.caption, color: colors.text, fontWeight: '700' },
  marketplaceReviews: { ...typography.caption, color: colors.mutedText },
  marketplaceLocation: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  marketplaceLocationText: { ...typography.caption, color: colors.mutedText, flex: 1 },
  marketplaceFooter: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
  marketplacePrice: { ...typography.caption, color: colors.text, flexShrink: 1 },
  marketplaceStoreButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, flexDirection: 'row', gap: spacing.xs, minHeight: 34, paddingHorizontal: spacing.md },
  marketplaceStoreButtonText: { ...typography.caption, color: colors.surface, fontWeight: '700' },
  arrows: { flexDirection: 'row', gap: spacing.xs },
  arrow: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, height: 34, justifyContent: 'center', width: 34 },
  disabled: { opacity: 0.32 },
  pressed: { opacity: 0.66, transform: [{ scale: 0.96 }] },
  viewport: { minWidth: 0, overflow: 'hidden', width: '100%' },
  content: { paddingBottom: spacing.md, paddingRight: spacing.lg },
  separator: { width: ITEM_GAP },
  skeletonRow: { flexDirection: 'row', gap: spacing.md, overflow: 'hidden' },
  skeleton: { backgroundColor: colors.skeleton, borderRadius: radius.lg, height: 205 },
  notice: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, flexDirection: 'row', gap: spacing.md, minHeight: 76, padding: spacing.md },
  noticeCopy: { flex: 1 },
  noticeTitle: { ...typography.label, color: colors.text },
  noticeText: { ...typography.caption, color: colors.mutedText, flex: 1 },
  retry: { borderColor: colors.primaryDark, borderRadius: radius.pill, borderWidth: 1, minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.md },
  retryText: { ...typography.label, color: colors.primaryDark, fontSize: 12 },
});
