import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { ProductCard } from '@/src/components/ProductCard';
import { SectionHeader } from '@/src/components/SectionHeader';
import { colors, layout, radius, spacing } from '@/src/constants/theme';
import type { AppProduct } from '@/src/types/models';
import { useI18n } from '@/src/i18n';

type PopularProductsCarouselProps = {
  products: AppProduct[];
  viewportWidth: number;
  onViewAll: () => void;
};

const AUTOPLAY_INTERVAL_MS = 4500;
const ITEM_GAP = spacing.md;

export function PopularProductsCarousel({ onViewAll, products, viewportWidth }: PopularProductsCarouselProps) {
  const { t } = useI18n();
  const listRef = useRef<FlatList<AppProduct>>(null);
  const activeIndexRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const pointerStartXRef = useRef<number | null>(null);
  const pointerDidDragRef = useRef(false);
  const isInteractingRef = useRef(false);
  const isProgrammaticScrollRef = useRef(false);
  const lastMovementAtRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const isPhone = viewportWidth < 720;

  const cardWidth = useMemo(() => {
    if (isPhone) return Math.floor((viewportWidth - ITEM_GAP) / 2);
    const itemsPerView = viewportWidth >= 1040 ? 3 : 2;
    return (viewportWidth - ITEM_GAP * (itemsPerView - 1)) / itemsPerView;
  }, [isPhone, viewportWidth]);
  const itemSpan = cardWidth + ITEM_GAP;

  const updateActiveIndex = useCallback((nextIndex: number) => {
    activeIndexRef.current = nextIndex;
    setActiveIndex(nextIndex);
  }, []);

  const scrollToProduct = useCallback((nextIndex: number) => {
    if (!products.length) return;
    const normalizedIndex = (nextIndex + products.length) % products.length;
    lastMovementAtRef.current = Date.now();
    isProgrammaticScrollRef.current = true;
    updateActiveIndex(normalizedIndex);
    listRef.current?.scrollToIndex({ animated: true, index: normalizedIndex, viewPosition: 0 });
  }, [products.length, updateActiveIndex]);

  useEffect(() => {
    if (products.length <= 1) return;
    lastMovementAtRef.current = Date.now();
    const interval = setInterval(() => {
      if (!isInteractingRef.current && Date.now() - lastMovementAtRef.current >= AUTOPLAY_INTERVAL_MS) {
        scrollToProduct(activeIndexRef.current + 1);
      }
    }, 250);
    return () => clearInterval(interval);
  }, [products.length, scrollToProduct]);

  useEffect(() => () => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
  }, []);

  const handleMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (isProgrammaticScrollRef.current) {
      isProgrammaticScrollRef.current = false;
      isInteractingRef.current = false;
      return;
    }
    const nextIndex = Math.max(0, Math.min(products.length - 1, Math.round(event.nativeEvent.contentOffset.x / itemSpan)));
    updateActiveIndex(nextIndex);
    isInteractingRef.current = false;
  };

  const arrows = (
    <View accessibilityRole="toolbar" style={styles.arrows}>
      <Pressable
        accessibilityHint={t('home.popularProducts')}
        accessibilityLabel={`${t('home.popularProducts')} ${t('nav.previous')}`}
        accessibilityRole="button"
        onPress={() => scrollToProduct(activeIndexRef.current - 1)}
        style={({ pressed }) => [styles.arrow, isPhone && styles.arrowCompact, pressed && styles.pressed]}>
        <Ionicons color={colors.text} name="chevron-back" size={isPhone ? 18 : 20} />
      </Pressable>
      <Pressable
        accessibilityHint={t('home.popularProducts')}
        accessibilityLabel={`${t('home.popularProducts')} ${t('nav.next')}`}
        accessibilityRole="button"
        onPress={() => scrollToProduct(activeIndexRef.current + 1)}
        style={({ pressed }) => [styles.arrow, isPhone && styles.arrowCompact, pressed && styles.pressed]}>
        <Ionicons color={colors.text} name="chevron-forward" size={isPhone ? 18 : 20} />
      </Pressable>
    </View>
  );

  return (
    <View>
      <SectionHeader
        accessory={arrows}
        actionLabel={t('home.viewAll')}
        onAction={onViewAll}
        subtitle={t('catalog.subtitle')}
        title={t('home.popularProducts')}
      />
      <View
        onPointerCancel={() => {
          pointerStartXRef.current = null;
          pointerDidDragRef.current = false;
          isInteractingRef.current = false;
        }}
        onPointerDown={(event) => {
          pointerStartXRef.current = event.nativeEvent.pageX;
          pointerDidDragRef.current = false;
          dragStartOffsetRef.current = activeIndexRef.current * itemSpan;
          isInteractingRef.current = true;
          isProgrammaticScrollRef.current = false;
        }}
        onPointerMove={(event) => {
          if (pointerStartXRef.current === null) return;
          const delta = event.nativeEvent.pageX - pointerStartXRef.current;
          if (Math.abs(delta) < 8) return;
          pointerDidDragRef.current = true;
          listRef.current?.scrollToOffset({ animated: false, offset: Math.max(0, dragStartOffsetRef.current - delta) });
        }}
        onPointerUp={(event) => {
          if (pointerStartXRef.current === null) return;
          const delta = event.nativeEvent.pageX - pointerStartXRef.current;
          if (pointerDidDragRef.current) {
            const threshold = Math.min(72, cardWidth * 0.22);
            const direction = delta < -threshold ? 1 : delta > threshold ? -1 : 0;
            scrollToProduct(activeIndexRef.current + direction);
          }
          pointerStartXRef.current = null;
          pointerDidDragRef.current = false;
          isInteractingRef.current = false;
        }}>
        <FlatList
          accessibilityLabel="Popular products carousel"
          contentContainerStyle={styles.content}
          data={products}
          decelerationRate="fast"
          disableIntervalMomentum
          getItemLayout={(_, index) => ({ index, length: itemSpan, offset: itemSpan * index })}
          horizontal
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          keyExtractor={(item) => String(item.id)}
          onMomentumScrollBegin={() => {
            isInteractingRef.current = true;
            lastMovementAtRef.current = Date.now();
          }}
          onMomentumScrollEnd={handleMomentumEnd}
          onScrollBeginDrag={() => {
            isInteractingRef.current = true;
            lastMovementAtRef.current = Date.now();
          }}
          onScrollEndDrag={() => { isInteractingRef.current = false; }}
          onScrollToIndexFailed={({ index }) => {
            listRef.current?.scrollToOffset({ animated: true, offset: index * itemSpan });
            if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
            retryTimerRef.current = setTimeout(() => {
              listRef.current?.scrollToIndex({ animated: true, index, viewPosition: 0 });
            }, 180);
          }}
          ref={listRef}
          renderItem={({ index, item }) => <ProductCard entranceIndex={index} product={item} width={cardWidth} />}
          showsHorizontalScrollIndicator={false}
          snapToInterval={itemSpan}
        />
      </View>
      <View accessibilityLabel={`Slide ${activeIndex + 1} of ${products.length}`} style={styles.dots}>
        {products.map((product, index) => (
          <Pressable
            accessibilityLabel={`Show popular product ${index + 1}`}
            accessibilityRole="button"
            key={product.id}
            onPress={() => scrollToProduct(index)}
            style={styles.dotTarget}>
            <View style={[styles.dot, index === activeIndex && styles.dotActive]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  arrows: { flexDirection: 'row', gap: spacing.sm },
  arrow: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    height: layout.minTouchTarget,
    justifyContent: 'center',
    width: layout.minTouchTarget,
  },
  arrowCompact: { height: 38, width: 38 },
  pressed: { opacity: 0.68, transform: [{ scale: 0.96 }] },
  content: { paddingBottom: spacing.sm, paddingRight: spacing.lg },
  separator: { width: ITEM_GAP },
  dots: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginTop: spacing.sm },
  dotTarget: { alignItems: 'center', height: 28, justifyContent: 'center', width: 22 },
  dot: { backgroundColor: colors.border, borderRadius: radius.pill, height: 7, width: 7 },
  dotActive: { backgroundColor: colors.primaryDark, width: 18 },
});
