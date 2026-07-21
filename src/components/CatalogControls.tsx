import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CategoryChips } from '@/src/components/CategoryChips';
import { colors, fontFamily, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import type { CatalogSort } from '@/src/hooks/useCatalogProducts';
import type { AppCategory } from '@/src/types/models';

export type CatalogFilters = {
  inStockOnly: boolean;
  minPrice: number | null;
  maxPrice: number | null;
  categoryId: number | null;
};

type CatalogControlsProps = {
  categories: AppCategory[];
  filters: CatalogFilters;
  onApplyFilters: (filters: CatalogFilters) => void;
  onChangeSort: (value: CatalogSort) => void;
  onCloseFilter: () => void;
  onCloseSort: () => void;
  onOpenFilter: () => void;
  onOpenSort: () => void;
  filterVisible: boolean;
  sort: CatalogSort;
  sortVisible: boolean;
};

const sortOptions: { value: CatalogSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];

function parsePrice(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function CatalogControls({
  categories,
  filterVisible,
  filters,
  onApplyFilters,
  onChangeSort,
  onCloseFilter,
  onCloseSort,
  onOpenFilter,
  onOpenSort,
  sort,
  sortVisible,
}: CatalogControlsProps) {
  const [draftInStock, setDraftInStock] = useState(filters.inStockOnly);
  const [draftMinPrice, setDraftMinPrice] = useState(filters.minPrice?.toString() ?? '');
  const [draftMaxPrice, setDraftMaxPrice] = useState(filters.maxPrice?.toString() ?? '');
  const [draftCategoryId, setDraftCategoryId] = useState<number | null>(filters.categoryId);
  const sortLabel = sortOptions.find((option) => option.value === sort)?.label ?? 'Newest';
  const activeFilterCount = useMemo(() => [
    filters.inStockOnly,
    filters.minPrice !== null,
    filters.maxPrice !== null,
    filters.categoryId !== null,
  ].filter(Boolean).length, [filters]);

  const openFilters = () => {
    setDraftInStock(filters.inStockOnly);
    setDraftMinPrice(filters.minPrice?.toString() ?? '');
    setDraftMaxPrice(filters.maxPrice?.toString() ?? '');
    setDraftCategoryId(filters.categoryId);
    onOpenFilter();
  };

  const applyFilters = () => {
    let minPrice = parsePrice(draftMinPrice);
    let maxPrice = parsePrice(draftMaxPrice);
    if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
      [minPrice, maxPrice] = [maxPrice, minPrice];
    }
    onApplyFilters({ categoryId: draftCategoryId, inStockOnly: draftInStock, maxPrice, minPrice });
    onCloseFilter();
  };

  const resetFilters = () => {
    setDraftInStock(false);
    setDraftMinPrice('');
    setDraftMaxPrice('');
    setDraftCategoryId(null);
    onApplyFilters({ categoryId: null, inStockOnly: false, maxPrice: null, minPrice: null });
    onCloseFilter();
  };

  return (
    <>
      <View style={styles.toolbar}>
        <Pressable
          accessibilityLabel={`Filters${activeFilterCount ? `, ${activeFilterCount} active` : ''}`}
          accessibilityRole="button"
          onPress={openFilters}
          style={({ pressed }) => [styles.control, activeFilterCount > 0 && styles.controlActive, pressed && styles.pressed]}>
          <Ionicons color={activeFilterCount ? colors.surface : colors.text} name="options-outline" size={19} />
          <Text style={[styles.controlText, activeFilterCount > 0 && styles.controlTextActive]}>Filters</Text>
          {activeFilterCount ? (
            <View style={styles.filterCount}><Text style={styles.filterCountText}>{activeFilterCount}</Text></View>
          ) : null}
        </Pressable>
        <Pressable
          accessibilityLabel={`Sort products, ${sortLabel}`}
          accessibilityRole="button"
          onPress={onOpenSort}
          style={({ pressed }) => [styles.control, styles.sortControl, pressed && styles.pressed]}>
          <Ionicons color={colors.text} name="swap-vertical-outline" size={19} />
          <Text numberOfLines={1} style={styles.controlText}>{sortLabel}</Text>
        </Pressable>
      </View>

      <Modal animationType="fade" onRequestClose={onCloseSort} transparent visible={sortVisible}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sort products</Text>
              <Pressable accessibilityLabel="Close sort" accessibilityRole="button" onPress={onCloseSort} style={styles.closeButton}>
                <Ionicons color={colors.text} name="close" size={22} />
              </Pressable>
            </View>
            {sortOptions.map((option) => {
              const selected = sort === option.value;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  key={option.value}
                  onPress={() => {
                    onChangeSort(option.value);
                    onCloseSort();
                  }}
                  style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
                  <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{option.label}</Text>
                  <Ionicons
                    color={selected ? colors.primaryDark : colors.border}
                    name={selected ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      <Modal animationType="fade" onRequestClose={onCloseFilter} transparent visible={filterVisible}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, styles.filterCard]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Filters</Text>
                <Text style={styles.modalSubtitle}>Refine the products already loaded</Text>
              </View>
              <Pressable accessibilityLabel="Close filters" accessibilityRole="button" onPress={onCloseFilter} style={styles.closeButton}>
                <Ionicons color={colors.text} name="close" size={22} />
              </Pressable>
            </View>

            <Pressable
              accessibilityLabel="In-stock products only"
              accessibilityRole="switch"
              accessibilityState={{ checked: draftInStock }}
              onPress={() => setDraftInStock((value) => !value)}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
              <View style={styles.optionCopy}>
                <Text style={styles.optionText}>In-stock products only</Text>
                <Text style={styles.optionDescription}>Hide products that cannot currently be ordered</Text>
              </View>
              <View style={[styles.switch, draftInStock && styles.switchActive]}>
                <View style={[styles.switchThumb, draftInStock && styles.switchThumbActive]} />
              </View>
            </Pressable>

            <Text style={styles.fieldLabel}>Price range</Text>
            <View style={styles.priceRow}>
              <View style={styles.priceField}>
                <Text style={styles.inputPrefix}>€</Text>
                <TextInput
                  accessibilityLabel="Minimum price"
                  inputMode="decimal"
                  keyboardType="decimal-pad"
                  onChangeText={setDraftMinPrice}
                  placeholder="Minimum"
                  placeholderTextColor={colors.mutedText}
                  style={styles.priceInput}
                  value={draftMinPrice}
                />
              </View>
              <Text style={styles.priceSeparator}>to</Text>
              <View style={styles.priceField}>
                <Text style={styles.inputPrefix}>€</Text>
                <TextInput
                  accessibilityLabel="Maximum price"
                  inputMode="decimal"
                  keyboardType="decimal-pad"
                  onChangeText={setDraftMaxPrice}
                  placeholder="Maximum"
                  placeholderTextColor={colors.mutedText}
                  style={styles.priceInput}
                  value={draftMaxPrice}
                />
              </View>
            </View>

            <Text style={styles.fieldLabel}>Category</Text>
            <CategoryChips categories={categories} onSelect={setDraftCategoryId} selectedId={draftCategoryId} />

            <View style={styles.modalActions}>
              <Pressable accessibilityRole="button" onPress={resetFilters} style={({ pressed }) => [styles.resetButton, pressed && styles.pressed]}>
                <Text style={styles.resetText}>Reset</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={applyFilters} style={({ pressed }) => [styles.applyButton, pressed && styles.pressed]}>
                <Text style={styles.applyText}>Apply filters</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', gap: spacing.sm },
  control: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  controlActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  sortControl: { flex: 1, justifyContent: 'flex-end' },
  controlText: { ...typography.label, color: colors.text, flexShrink: 1 },
  controlTextActive: { color: colors.surface },
  filterCount: { alignItems: 'center', backgroundColor: colors.accent, borderRadius: radius.pill, height: 20, justifyContent: 'center', minWidth: 20 },
  filterCountText: { ...typography.caption, color: colors.surface, fontSize: 10, fontWeight: '800' },
  pressed: { opacity: 0.68, transform: [{ scale: 0.99 }] },
  modalBackdrop: {
    alignItems: 'center',
    backgroundColor: colors.overlay,
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    maxWidth: 440,
    padding: spacing.xl,
    width: '100%',
    ...shadows.card,
  },
  filterCard: { maxWidth: 560 },
  modalHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md },
  modalTitle: { ...typography.h2, color: colors.text },
  modalSubtitle: { ...typography.caption, color: colors.mutedText, marginTop: 2 },
  closeButton: { alignItems: 'center', height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  option: {
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 58,
    paddingVertical: spacing.md,
  },
  optionCopy: { flex: 1 },
  optionText: { ...typography.body, color: colors.text, flex: 1 },
  optionTextSelected: { color: colors.primaryDark, fontWeight: '700' },
  optionDescription: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  switch: { backgroundColor: colors.border, borderRadius: radius.pill, height: 28, justifyContent: 'center', padding: 3, width: 48 },
  switchActive: { backgroundColor: colors.primary },
  switchThumb: { backgroundColor: colors.surface, borderRadius: radius.pill, height: 22, width: 22 },
  switchThumbActive: { alignSelf: 'flex-end' },
  fieldLabel: { ...typography.label, color: colors.text, marginBottom: spacing.sm, marginTop: spacing.lg },
  priceRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  priceField: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  inputPrefix: { ...typography.body, color: colors.mutedText },
  priceInput: { color: colors.text, flex: 1, fontFamily, fontSize: 15, minWidth: 0, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  priceSeparator: { ...typography.caption, color: colors.mutedText },
  modalActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  resetButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.xl,
  },
  resetText: { ...typography.label, color: colors.text },
  applyButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, flex: 1, justifyContent: 'center', minHeight: 48 },
  applyText: { ...typography.label, color: colors.surface },
});
