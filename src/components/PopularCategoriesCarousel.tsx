import { Ionicons } from '@expo/vector-icons';
import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type PointerEvent,
} from 'react-native';

import { CategoryCard } from '@/src/components/CategoryCard';
import { colors, radius, spacing } from '@/src/constants/theme';
import type { AppCategory } from '@/src/types/models';

type PopularCategoriesCarouselProps = {
  cardWidth: number;
  categories: AppCategory[];
  onCategoryPress: (category: AppCategory) => void;
};

type WebWheelEvent = {
  deltaX?: number;
  deltaY?: number;
  nativeEvent?: {
    deltaX?: number;
    deltaY?: number;
  };
  preventDefault?: () => void;
};

type PointerCaptureTarget = {
  releasePointerCapture?: (pointerId: number) => void;
  setPointerCapture?: (pointerId: number) => void;
};

const ITEM_GAP = spacing.md;
const SCROLL_BOUNDARY_EPSILON = 2;
const MOUSE_DRAG_THRESHOLD = 7;

export function PopularCategoriesCarousel({ cardWidth, categories, onCategoryPress }: PopularCategoriesCarouselProps) {
  const listRef = useRef<FlatList<AppCategory>>(null);
  const offsetRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const dragStartXRef = useRef(0);
  const dragMovedRef = useRef(false);
  const hasPointerCaptureRef = useRef(false);
  const isMouseDraggingRef = useRef(false);
  const contentWidthRef = useRef(0);
  const viewportWidthRef = useRef(0);
  const maxOffsetRef = useRef(0);
  const pendingArrowOffsetRef = useRef<number | null>(null);
  const [canScrollPrevious, setCanScrollPrevious] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(categories.length > 1);
  const itemStride = cardWidth + ITEM_GAP;

  const updateScrollState = useCallback((offset = offsetRef.current) => {
    const nextMaxOffset = Math.max(0, contentWidthRef.current - viewportWidthRef.current);
    const nextOffset = Math.max(0, Math.min(offset, nextMaxOffset));
    maxOffsetRef.current = nextMaxOffset;
    offsetRef.current = nextOffset;
    setCanScrollPrevious(nextOffset > SCROLL_BOUNDARY_EPSILON);
    setCanScrollNext(nextOffset < nextMaxOffset - SCROLL_BOUNDARY_EPSILON);
  }, []);

  const scrollToOffsetSafely = useCallback((offset: number, animated: boolean) => {
    const nextOffset = Math.max(0, Math.min(offset, maxOffsetRef.current));
    try {
      listRef.current?.scrollToOffset({ animated, offset: nextOffset });
      if (!animated) updateScrollState(nextOffset);
    } catch {
      requestAnimationFrame(() => {
        listRef.current?.scrollToOffset({ animated: false, offset: nextOffset });
        updateScrollState(nextOffset);
      });
    }
  }, [updateScrollState]);

  const scrollByCard = useCallback((direction: -1 | 1) => {
    const maxOffset = maxOffsetRef.current;
    const currentOffset = pendingArrowOffsetRef.current ?? offsetRef.current;
    const isAtStart = currentOffset <= SCROLL_BOUNDARY_EPSILON;
    const isAtEnd = currentOffset >= maxOffset - SCROLL_BOUNDARY_EPSILON;
    if ((direction < 0 && isAtStart) || (direction > 0 && isAtEnd)) return;

    const rawTarget = currentOffset + direction * itemStride;
    const nextOffset = direction < 0 && rawTarget <= SCROLL_BOUNDARY_EPSILON
      ? 0
      : direction > 0 && rawTarget >= maxOffset - SCROLL_BOUNDARY_EPSILON
        ? maxOffset
        : Math.max(0, Math.min(rawTarget, maxOffset));

    pendingArrowOffsetRef.current = nextOffset;
    scrollToOffsetSafely(nextOffset, true);
  }, [itemStride, scrollToOffsetSafely]);

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    contentWidthRef.current = event.nativeEvent.contentSize.width;
    viewportWidthRef.current = event.nativeEvent.layoutMeasurement.width;
    updateScrollState(event.nativeEvent.contentOffset.x);
    if (
      pendingArrowOffsetRef.current !== null
      && Math.abs(event.nativeEvent.contentOffset.x - pendingArrowOffsetRef.current) <= SCROLL_BOUNDARY_EPSILON
    ) {
      pendingArrowOffsetRef.current = null;
    }
  }, [updateScrollState]);

  const handleMomentumScrollEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    pendingArrowOffsetRef.current = null;
    handleScroll(event);
  }, [handleScroll]);

  const handleScrollBeginDrag = useCallback(() => {
    pendingArrowOffsetRef.current = null;
  }, []);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const previousOffset = offsetRef.current;
    viewportWidthRef.current = event.nativeEvent.layout.width;
    updateScrollState(previousOffset);
    if (previousOffset > maxOffsetRef.current + SCROLL_BOUNDARY_EPSILON) {
      pendingArrowOffsetRef.current = null;
      scrollToOffsetSafely(maxOffsetRef.current, false);
    }
  }, [scrollToOffsetSafely, updateScrollState]);

  const handleContentSizeChange = useCallback((contentWidth: number) => {
    const previousOffset = offsetRef.current;
    contentWidthRef.current = contentWidth;
    updateScrollState(previousOffset);
    if (previousOffset > maxOffsetRef.current + SCROLL_BOUNDARY_EPSILON) {
      pendingArrowOffsetRef.current = null;
      scrollToOffsetSafely(maxOffsetRef.current, false);
    }
  }, [scrollToOffsetSafely, updateScrollState]);

  const handleWheel = useCallback((event: WebWheelEvent) => {
    const nativeEvent = event.nativeEvent ?? event;
    const deltaX = nativeEvent.deltaX ?? 0;
    const deltaY = nativeEvent.deltaY ?? 0;
    const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
    if (!delta || maxOffsetRef.current <= 0) return;

    event.preventDefault?.();
    pendingArrowOffsetRef.current = null;
    scrollToOffsetSafely(offsetRef.current + delta, false);
  }, [scrollToOffsetSafely]);

  const handlePointerDown = useCallback((event: PointerEvent) => {
    if (Platform.OS !== 'web' || event.nativeEvent.pointerType !== 'mouse' || event.nativeEvent.button !== 0) return;
    isMouseDraggingRef.current = true;
    pendingArrowOffsetRef.current = null;
    dragMovedRef.current = false;
    hasPointerCaptureRef.current = false;
    dragStartXRef.current = event.nativeEvent.pageX;
    dragStartOffsetRef.current = offsetRef.current;
  }, []);

  const handlePointerMove = useCallback((event: PointerEvent) => {
    if (!isMouseDraggingRef.current) return;
    const deltaX = event.nativeEvent.pageX - dragStartXRef.current;
    if (!dragMovedRef.current && Math.abs(deltaX) >= MOUSE_DRAG_THRESHOLD) {
      dragMovedRef.current = true;
      (event.currentTarget as unknown as PointerCaptureTarget).setPointerCapture?.(event.nativeEvent.pointerId);
      hasPointerCaptureRef.current = true;
    }
    if (!dragMovedRef.current) return;
    event.preventDefault();
    scrollToOffsetSafely(dragStartOffsetRef.current - deltaX, false);
  }, [scrollToOffsetSafely]);

  const finishPointerDrag = useCallback((event: PointerEvent) => {
    if (!isMouseDraggingRef.current) return;
    isMouseDraggingRef.current = false;
    if (hasPointerCaptureRef.current) {
      (event.currentTarget as unknown as PointerCaptureTarget).releasePointerCapture?.(event.nativeEvent.pointerId);
      hasPointerCaptureRef.current = false;
    }
    if (!dragMovedRef.current) return;
    event.preventDefault();
    const snappedOffset = Math.round(offsetRef.current / itemStride) * itemStride;
    scrollToOffsetSafely(snappedOffset, true);
  }, [itemStride, scrollToOffsetSafely]);

  const webWheelProps = Platform.OS === 'web' ? { onWheel: handleWheel } : {};
  const webPointerProps = Platform.OS === 'web' ? {
    onPointerCancel: finishPointerDrag,
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: finishPointerDrag,
  } : {};

  return (
    <View style={styles.container}>
      {Platform.OS === 'web' ? (
        <View accessibilityRole="toolbar" style={styles.controls}>
          <Pressable
            accessibilityLabel="Previous popular category"
            accessibilityRole="button"
            accessibilityState={{ disabled: !canScrollPrevious }}
            disabled={!canScrollPrevious}
            onPress={() => scrollByCard(-1)}
            style={({ pressed }) => [
              styles.arrowButton,
              !canScrollPrevious && styles.arrowDisabled,
              pressed && canScrollPrevious && styles.arrowPressed,
            ]}>
            <Ionicons color={colors.text} name="chevron-back" size={18} />
          </Pressable>
          <Pressable
            accessibilityLabel="Next popular category"
            accessibilityRole="button"
            accessibilityState={{ disabled: !canScrollNext }}
            disabled={!canScrollNext}
            onPress={() => scrollByCard(1)}
            style={({ pressed }) => [
              styles.arrowButton,
              !canScrollNext && styles.arrowDisabled,
              pressed && canScrollNext && styles.arrowPressed,
            ]}>
            <Ionicons color={colors.text} name="chevron-forward" size={18} />
          </Pressable>
        </View>
      ) : null}

      <View
        {...webPointerProps}
        {...webWheelProps}
        onLayout={handleLayout}
        style={styles.viewport}>
        <FlatList
          contentContainerStyle={styles.content}
          data={categories}
          decelerationRate="fast"
          disableIntervalMomentum
          getItemLayout={(_, index) => ({ index, length: itemStride, offset: itemStride * index })}
          horizontal
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          keyExtractor={(item) => String(item.id)}
          onContentSizeChange={handleContentSizeChange}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          onScroll={handleScroll}
          onScrollBeginDrag={handleScrollBeginDrag}
          ref={listRef}
          renderItem={({ item }) => (
            <CategoryCard category={item} onPress={() => onCategoryPress(item)} width={cardWidth} />
          )}
          scrollEventThrottle={16}
          showsHorizontalScrollIndicator={false}
          snapToAlignment="start"
          snapToInterval={itemStride}
          style={styles.list}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { minWidth: 0, width: '100%' },
  controls: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'flex-end',
    marginBottom: spacing.sm,
  },
  arrowButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  arrowDisabled: { opacity: 0.32 },
  arrowPressed: { backgroundColor: colors.primarySoft, opacity: 0.72 },
  viewport: { minWidth: 0, overflow: 'hidden', width: '100%' },
  list: { minWidth: 0, width: '100%' },
  content: { paddingBottom: spacing.md, paddingRight: spacing.lg },
  separator: { width: ITEM_GAP },
});
