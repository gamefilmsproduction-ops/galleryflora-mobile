import { FlatList, Pressable, StyleSheet, Text } from 'react-native';

import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import type { AppCategory } from '@/src/types/models';

type CategoryChipsProps = {
  categories: AppCategory[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
};

export function CategoryChips({ categories, onSelect, selectedId }: CategoryChipsProps) {
  return (
    <FlatList
      contentContainerStyle={styles.content}
      data={[{ id: 0, name: 'All flowers' } as AppCategory, ...categories]}
      horizontal
      keyExtractor={(item) => String(item.id)}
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
      showsHorizontalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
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
  pressed: { opacity: 0.68 },
});
