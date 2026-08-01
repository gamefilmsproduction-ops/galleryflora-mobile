import { Ionicons } from '@expo/vector-icons';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import type { AppCategory } from '@/src/types/models';

type CategoryChipsProps = {
  categories: AppCategory[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  showScrollButton?: boolean;
};

export function CategoryChips({ categories, onSelect, selectedId, showScrollButton = false }: CategoryChipsProps) {
  const listRef = useRef<FlatList<AppCategory>>(null);
  const offsetRef = useRef(0);
  const contentWidthRef = useRef(0);
  const viewportWidthRef = useRef(0);
  const [hasMore, setHasMore] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const items = useMemo(() => [{ id: 0, name: 'All flowers' } as AppCategory, ...categories], [categories]);

  const updateScrollState = useCallback((offset: number) => {
    const nextOffset = Math.max(0, offset);
    offsetRef.current = nextOffset;
    const maxOffset = Math.max(0, contentWidthRef.current - viewportWidthRef.current);
    setHasPrevious(nextOffset > 2);
    setHasMore(maxOffset - nextOffset > 2);
  }, []);

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    contentWidthRef.current = event.nativeEvent.contentSize.width;
    viewportWidthRef.current = event.nativeEvent.layoutMeasurement.width;
    updateScrollState(event.nativeEvent.contentOffset.x);
  }, [updateScrollState]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    viewportWidthRef.current = event.nativeEvent.layout.width;
    updateScrollState(offsetRef.current);
  }, [updateScrollState]);

  return (
    <View style={styles.root}>
      <FlatList
        contentContainerStyle={styles.content}
        data={items}
        horizontal
        keyExtractor={(item) => String(item.id)}
        onContentSizeChange={(contentWidth) => {
          contentWidthRef.current = contentWidth;
          updateScrollState(offsetRef.current);
        }}
        onScroll={handleScroll}
        onLayout={handleLayout}
        ref={listRef}
        renderItem={({ item }) => {
          const id = item.id || null;
          const selected = selectedId === id;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelect(id)}
              style={({ pressed }) => [
                styles.chip,
                selected && styles.chipSelected,
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.text, selected && styles.textSelected]}>{item.name}</Text>
            </Pressable>
          );
        }}
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        style={styles.list}
      />
      {showScrollButton && (hasPrevious || hasMore) ? (
        <View style={styles.scrollButtons}>
          {hasPrevious ? (
            <Pressable
              accessibilityLabel="Show previous categories"
              accessibilityRole="button"
              onPress={() => listRef.current?.scrollToOffset({ animated: true, offset: Math.max(0, offsetRef.current - viewportWidthRef.current * 0.8) })}
              style={({ pressed }) => [styles.scrollButton, pressed && styles.pressed]}>
              <Ionicons color={colors.primaryDark} name="chevron-back" size={18} />
            </Pressable>
          ) : null}
          {hasMore ? (
            <Pressable
              accessibilityLabel="Show more categories"
              accessibilityRole="button"
              onPress={() => listRef.current?.scrollToOffset({ animated: true, offset: offsetRef.current + viewportWidthRef.current * 0.8 })}
              style={({ pressed }) => [styles.scrollButton, pressed && styles.pressed]}>
              <Ionicons color={colors.primaryDark} name="chevron-forward" size={18} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', flexDirection: 'row', minWidth: 0, width: '100%' },
  list: { flex: 1, minWidth: 0 },
  content: { gap: spacing.sm, paddingRight: spacing.lg },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
  },
  chipSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  text: { ...typography.label, color: colors.text },
  textSelected: { color: colors.surface },
  scrollButtons: { flexDirection: 'row', gap: spacing.xs, marginLeft: spacing.sm },
  scrollButton: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  pressed: { opacity: 0.68 },
});
