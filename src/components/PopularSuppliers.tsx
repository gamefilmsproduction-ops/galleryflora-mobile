import { Ionicons } from '@expo/vector-icons';
import { useCallback, useRef, useState } from 'react';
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

import type { AppSupplier } from '@/src/api/suppliers';
import { SectionHeader } from '@/src/components/SectionHeader';
import { SupplierCard } from '@/src/components/SupplierCard';
import { colors, radius, spacing, typography } from '@/src/constants/theme';
import { useSuppliers } from '@/src/hooks/useSuppliers';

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

export function PopularSuppliers({ cardWidth, onViewAll }: PopularSuppliersProps) {
  const { width } = useWindowDimensions();
  const { message, retry, status, suppliers } = useSuppliers({ perPage: 6 });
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
  const [canPrevious, setCanPrevious] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const stride = cardWidth + ITEM_GAP;
  const showArrows = Platform.OS === 'web' || width >= 768;

  const updateScrollState = useCallback((offset: number) => {
    const maxOffset = Math.max(0, contentWidthRef.current - viewportWidthRef.current);
    const nextOffset = Math.max(0, Math.min(offset, maxOffset));
    maxOffsetRef.current = maxOffset;
    offsetRef.current = nextOffset;
    setCanPrevious(nextOffset > 2);
    setCanNext(nextOffset < maxOffset - 2);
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

  const scrollByCard = useCallback((direction: -1 | 1) => {
    scrollTo(offsetRef.current + direction * stride, true);
  }, [scrollTo, stride]);

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    contentWidthRef.current = event.nativeEvent.contentSize.width;
    viewportWidthRef.current = event.nativeEvent.layoutMeasurement.width;
    updateScrollState(event.nativeEvent.contentOffset.x);
  }, [updateScrollState]);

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
    scrollTo(offsetRef.current + delta, false);
  }, [scrollTo]);

  const handlePointerDown = useCallback((event: PointerEvent) => {
    if (Platform.OS !== 'web' || event.nativeEvent.pointerType !== 'mouse' || event.nativeEvent.button !== 0) return;
    draggingRef.current = true;
    dragMovedRef.current = false;
    capturedRef.current = false;
    dragStartXRef.current = event.nativeEvent.pageX;
    dragStartOffsetRef.current = offsetRef.current;
  }, []);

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
    if (!dragMovedRef.current) return;
    event.preventDefault();
    scrollTo(Math.round(offsetRef.current / stride) * stride, true);
  }, [scrollTo, stride]);

  const arrows = showArrows ? (
    <View accessibilityRole="toolbar" style={styles.arrows}>
      <Pressable
        accessibilityLabel="Previous popular supplier"
        accessibilityRole="button"
        accessibilityState={{ disabled: !canPrevious }}
        disabled={!canPrevious}
        onPress={() => scrollByCard(-1)}
        style={({ pressed }) => [styles.arrow, !canPrevious && styles.disabled, pressed && styles.pressed]}>
        <Ionicons color={colors.text} name="chevron-back" size={17} />
      </Pressable>
      <Pressable
        accessibilityLabel="Next popular supplier"
        accessibilityRole="button"
        accessibilityState={{ disabled: !canNext }}
        disabled={!canNext}
        onPress={() => scrollByCard(1)}
        style={({ pressed }) => [styles.arrow, !canNext && styles.disabled, pressed && styles.pressed]}>
        <Ionicons color={colors.text} name="chevron-forward" size={17} />
      </Pressable>
    </View>
  ) : null;

  return (
    <View style={styles.root}>
      <SectionHeader
        accessory={arrows}
        actionLabel="View all"
        onAction={onViewAll}
        subtitle="Verified growers and flower exporters"
        title="Popular suppliers"
      />

      {status === 'loading' ? (
        <View accessibilityLabel="Loading popular suppliers" style={styles.skeletonRow}>
          {[0, 1].map((item) => <View key={item} style={[styles.skeleton, { width: cardWidth }]} />)}
        </View>
      ) : null}

      {status === 'error' ? (
        <View style={styles.notice}>
          <Ionicons color={colors.mutedText} name="cloud-offline-outline" size={22} />
          <View style={styles.noticeCopy}>
            <Text style={styles.noticeTitle}>Suppliers are temporarily unavailable</Text>
            <Text numberOfLines={2} style={styles.noticeText}>{message}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={retry} style={({ pressed }) => [styles.retry, pressed && styles.pressed]}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {status === 'empty' ? (
        <View style={styles.notice}>
          <Ionicons color={colors.primaryDark} name="storefront-outline" size={22} />
          <Text style={styles.noticeText}>The approved supplier network is being updated.</Text>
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
            data={suppliers}
            decelerationRate="fast"
            disableIntervalMomentum
            getItemLayout={(_, index) => ({ index, length: stride, offset: stride * index })}
            horizontal
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            keyExtractor={(supplier) => String(supplier.id)}
            onContentSizeChange={(contentWidth) => {
              contentWidthRef.current = contentWidth;
              updateScrollState(offsetRef.current);
            }}
            onMomentumScrollEnd={handleScroll}
            onScroll={handleScroll}
            ref={listRef}
            renderItem={({ index, item }) => <SupplierCard compact entranceIndex={index} supplier={item} width={cardWidth} />}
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
