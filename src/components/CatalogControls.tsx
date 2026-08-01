import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { ProductFiltersSheet, SORT_OPTIONS, countProductFilters, type ProductFilters } from '@/src/components/ProductFiltersSheet';
import { colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import type { CatalogSort } from '@/src/hooks/useCatalogProducts';
import type { AppCategory } from '@/src/types/models';
import { useSuppliers } from '@/src/hooks/useSuppliers';
import { useI18n } from '@/src/i18n';

export type CatalogFilters = ProductFilters;

type CatalogControlsProps = {
  categories: AppCategory[];
  filterVisible: boolean;
  filters: CatalogFilters;
  onApplyFilters: (filters: CatalogFilters) => void;
  onChangeSort: (value: CatalogSort) => void;
  onCloseFilter: () => void;
  onCloseSort: () => void;
  onOpenFilter: () => void;
  onOpenSort: () => void;
  sort: CatalogSort;
  sortVisible: boolean;
};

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
  const { t } = useI18n();
  const { suppliers } = useSuppliers({ enabled: filterVisible, loadAll: true, perPage: 100 });
  const activeFilterCount = countProductFilters(filters);
  const sortLabel = sort === 'popular' ? t('sort.popular') : sort === 'price-asc' ? t('sort.priceAsc') : sort === 'price-desc' ? t('sort.priceDesc') : sort === 'rating' ? t('sort.rating') : t('sort.newest');

  return (
    <>
      <View style={styles.toolbar}>
        <Pressable accessibilityLabel={t('filters.filters') + (activeFilterCount ? ', ' + activeFilterCount + ' active' : '')} accessibilityRole="button" onPress={onOpenFilter} style={({ pressed }) => [styles.control, activeFilterCount > 0 && styles.controlActive, pressed && styles.pressed]}>
          <Ionicons color={activeFilterCount ? colors.surface : colors.text} name="options-outline" size={19} />
          <Text style={[styles.controlText, activeFilterCount > 0 && styles.controlTextActive]}>{t('filters.filters')}</Text>
          {activeFilterCount ? <View style={styles.filterCount}><Text style={styles.filterCountText}>{activeFilterCount}</Text></View> : null}
        </Pressable>
        <Pressable accessibilityLabel={`${t('filters.sortProducts')}, ${sortLabel}`} accessibilityRole="button" onPress={onOpenSort} style={({ pressed }) => [styles.control, styles.sortControl, pressed && styles.pressed]}>
          <Ionicons color={colors.text} name="swap-vertical-outline" size={19} />
          <Text numberOfLines={1} style={styles.controlText}>{sortLabel}</Text>
        </Pressable>
      </View>

      <Modal animationType="fade" onRequestClose={onCloseSort} transparent visible={sortVisible}>
        <View style={styles.modalBackdrop}>
          <View style={styles.sortCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('filters.sortProducts')}</Text>
              <Pressable accessibilityLabel={t('nav.previous')} accessibilityRole="button" onPress={onCloseSort} style={styles.closeButton}><Ionicons color={colors.text} name="close" size={22} /></Pressable>
            </View>
            {SORT_OPTIONS.map((option) => {
              const selected = sort === option.value;
              return (
                <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} key={option.value} onPress={() => { onChangeSort(option.value); onCloseSort(); }} style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
                  <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{option.value === 'popular' ? t('sort.popular') : option.value === 'price-asc' ? t('sort.priceAsc') : option.value === 'price-desc' ? t('sort.priceDesc') : option.value === 'rating' ? t('sort.rating') : t('sort.newest')}</Text>
                  <Ionicons color={selected ? colors.primaryDark : colors.border} name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} />
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      <ProductFiltersSheet key={filterVisible ? 'filters-open' : 'filters-closed'} categories={categories} filters={filters} onApply={onApplyFilters} onClose={onCloseFilter} suppliers={suppliers} visible={filterVisible} />
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', gap: spacing.sm },
  control: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md },
  controlActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  sortControl: { flex: 1, justifyContent: 'flex-end' },
  controlText: { ...typography.label, color: colors.text, flexShrink: 1 },
  controlTextActive: { color: colors.surface },
  filterCount: { alignItems: 'center', backgroundColor: colors.accent, borderRadius: radius.pill, height: 20, justifyContent: 'center', minWidth: 20 },
  filterCountText: { ...typography.caption, color: colors.surface, fontSize: 10, fontWeight: '800' },
  pressed: { opacity: 0.68, transform: [{ scale: 0.99 }] },
  modalBackdrop: { alignItems: 'center', backgroundColor: colors.overlay, flex: 1, justifyContent: 'center', padding: spacing.lg },
  sortCard: { backgroundColor: colors.surface, borderRadius: radius.xl, maxWidth: 440, padding: spacing.xl, width: '100%', ...shadows.card },
  modalHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md },
  modalTitle: { ...typography.h2, color: colors.text },
  closeButton: { alignItems: 'center', height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  option: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', gap: spacing.md, minHeight: 58, paddingVertical: spacing.md },
  optionText: { ...typography.body, color: colors.text, flex: 1 },
  optionTextSelected: { color: colors.primaryDark, fontWeight: '700' },
});
