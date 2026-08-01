import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppSupplier } from '@/src/api/suppliers';
import { colors, fontFamily, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import type { CatalogSort } from '@/src/hooks/useCatalogProducts';
import type { AppCategory, AppProduct } from '@/src/types/models';
import { useI18n } from '@/src/i18n';

export type ProductFilters = {
  categoryId: number | null;
  categoryNames: string[];
  colors: string[];
  featuredOnly: boolean;
  inStockOnly: boolean;
  maxPrice: number | null;
  minOrderQuantity: number | null;
  minPrice: number | null;
  packSizes: string[];
  stemLengths: string[];
  supplierCountries: string[];
  supplierIds: number[];
  verifiedOnly: boolean;
};

export const COLOR_OPTIONS = ['White', 'Red', 'Pink', 'Yellow', 'Orange', 'Purple', 'Blue', 'Green', 'Mixed'];
export const FLOWER_TYPE_OPTIONS = ['Roses', 'Tulips', 'Peonies', 'Hydrangeas', 'Chrysanthemums', 'Carnations', 'Lisianthus', 'Orchids', 'Greenery'];
export const STEM_OPTIONS = ['40', '50', '60', '70', '80'];
export const SORT_OPTIONS: { label: string; value: CatalogSort }[] = [
  { label: 'Popular', value: 'popular' },
  { label: 'Newest', value: 'newest' },
  { label: 'Price low to high', value: 'price-asc' },
  { label: 'Price high to low', value: 'price-desc' },
  { label: 'Rating', value: 'rating' },
];

export function createEmptyProductFilters(): ProductFilters {
  return {
    categoryId: null,
    categoryNames: [],
    colors: [],
    featuredOnly: false,
    inStockOnly: false,
    maxPrice: null,
    minOrderQuantity: null,
    minPrice: null,
    packSizes: [],
    stemLengths: [],
    supplierCountries: [],
    supplierIds: [],
    verifiedOnly: false,
  };
}

function normalized(value: string) {
  return value.trim().toLocaleLowerCase();
}

function numericValue(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = value.replace(',', '.').match(/\d+(?:\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function countProductFilters(filters: ProductFilters) {
  return [
    filters.categoryId !== null,
    filters.categoryNames.length > 0,
    filters.colors.length > 0,
    filters.featuredOnly,
    filters.inStockOnly,
    filters.maxPrice !== null,
    filters.minOrderQuantity !== null,
    filters.minPrice !== null,
    filters.packSizes.length > 0,
    filters.stemLengths.length > 0,
    filters.supplierCountries.length > 0,
    filters.supplierIds.length > 0,
    filters.verifiedOnly,
  ].filter(Boolean).length;
}

export function matchesProductFilters(product: AppProduct, filters: ProductFilters) {
  if (filters.categoryId !== null && !product.categoryIds.includes(filters.categoryId)) return false;
  if (filters.inStockOnly && !product.isInStock) return false;
  const lowestPrice = product.price.range?.min ?? product.price.amount;
  const highestPrice = product.price.range?.max ?? product.price.amount;
  if (filters.minPrice !== null && highestPrice < filters.minPrice) return false;
  if (filters.maxPrice !== null && lowestPrice > filters.maxPrice) return false;

  const productText = normalized([product.name, ...product.categoryNames].join(' '));
  if (filters.colors.length && !filters.colors.some((color) => productText.includes(normalized(color)))) return false;
  if (filters.categoryNames.length && !filters.categoryNames.some((category) => productText.includes(normalized(category)))) return false;
  if (filters.minOrderQuantity !== null) {
    const minimumOrder = numericValue(product.minimumOrder);
    if (minimumOrder === null || minimumOrder < filters.minOrderQuantity) return false;
  }
  if (filters.stemLengths.length) {
    const stemLength = numericValue(product.stemLength);
    if (stemLength === null || !filters.stemLengths.some((value) => stemLength === Number(value))) return false;
  }
  if (filters.packSizes.length) {
    const pack = normalized(product.pack ?? '');
    if (!filters.packSizes.some((value) => pack.includes(normalized(value)))) return false;
  }
  return true;
}

export function resolveSupplierIdsForFilters(filters: ProductFilters, suppliers: AppSupplier[]) {
  const hasSupplierCriteria = filters.supplierIds.length
    || filters.supplierCountries.length
    || filters.verifiedOnly
    || filters.featuredOnly;
  if (!hasSupplierCriteria || !suppliers.length) return filters.supplierIds;
  return suppliers.filter((supplier) => (
    (!filters.supplierIds.length || filters.supplierIds.includes(supplier.id))
    && (!filters.supplierCountries.length || filters.supplierCountries.includes(supplier.countryCode ?? ''))
    && (!filters.verifiedOnly || supplier.trusted)
    && (!filters.featuredOnly || supplier.featured)
  )).map((supplier) => supplier.id);
}

type ProductFiltersSheetProps = {
  categories: AppCategory[];
  filters: ProductFilters;
  onApply: (filters: ProductFilters) => void;
  onChangeSort?: (sort: CatalogSort) => void;
  onClose: () => void;
  sort?: CatalogSort;
  suppliers: AppSupplier[];
  title?: string;
  visible: boolean;
};

function FilterChip({ label, onPress, selected }: { label: string; onPress: () => void; selected: boolean }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={onPress} style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}>
      <Text numberOfLines={1} style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
      {selected ? <Ionicons color={colors.surface} name="checkmark" size={14} /> : null}
    </Pressable>
  );
}

export function ProductFiltersSheet({
  categories,
  filters,
  onApply,
  onChangeSort,
  onClose,
  sort = 'newest',
  suppliers,
  title,
  visible,
}: ProductFiltersSheetProps) {
  const { t } = useI18n();
  const sheetTitle = title ?? t('filters.filters');
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<ProductFilters>(filters);
  const [maxPriceText, setMaxPriceText] = useState('');
  const [minOrderText, setMinOrderText] = useState('');
  const [minPriceText, setMinPriceText] = useState('');
  const [sortDraft, setSortDraft] = useState<CatalogSort>(sort);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [rangeWidth, setRangeWidth] = useState(0);

  const categoryOptions = useMemo(() => {
    const names = new Map<string, string>();
    [...FLOWER_TYPE_OPTIONS, ...categories.map((category) => category.name)]
      .map((name) => name.trim())
      .filter(Boolean)
      .forEach((name) => names.set(normalized(name), name));
    return [...names.values()];
  }, [categories]);
  const countryOptions = useMemo(() => {
    const countries = new Map<string, string>();
    suppliers.forEach((supplier) => {
      if (supplier.countryCode) countries.set(supplier.countryCode, supplier.countryName ?? supplier.countryCode);
    });
    return [...countries.entries()].map(([value, label]) => ({ label, value }));
  }, [suppliers]);
  const visibleSuppliers = useMemo(() => {
    const query = normalized(supplierSearch);
    return query ? suppliers.filter((supplier) => normalized(supplier.name).includes(query)) : suppliers;
  }, [supplierSearch, suppliers]);
  const packOptions = useMemo(() => new Set(['5', '10', '20', '25']), []);
  const maxPricePercent = Math.min(100, Math.max(0, numericValue(maxPriceText) ?? 72));
  const rangeFillWidth = rangeWidth * maxPricePercent / 100;

  const toggleListValue = (key: 'categoryNames' | 'colors' | 'packSizes' | 'stemLengths' | 'supplierCountries', value: string) => {
    setDraft((current) => ({
      ...current,
      [key]: current[key].includes(value) ? current[key].filter((item) => item !== value) : [...current[key], value],
    }));
  };
  const toggleSupplier = (supplier: AppSupplier) => {
    setDraft((current) => ({
      ...current,
      supplierIds: current.supplierIds.includes(supplier.id)
        ? current.supplierIds.filter((id) => id !== supplier.id)
        : [...current.supplierIds, supplier.id],
    }));
  };
  const apply = () => {
    const minPrice = numericValue(minPriceText);
    const maxPrice = numericValue(maxPriceText);
    const nextFilters = {
      ...draft,
      maxPrice: minPrice !== null && maxPrice !== null && minPrice > maxPrice ? minPrice : maxPrice,
      minOrderQuantity: numericValue(minOrderText),
      minPrice: minPrice !== null && maxPrice !== null && minPrice > maxPrice ? maxPrice : minPrice,
      supplierIds: resolveSupplierIdsForFilters(draft, suppliers),
    };
    onApply(nextFilters);
    onChangeSort?.(sortDraft);
    onClose();
  };
  const reset = () => {
    const empty = createEmptyProductFilters();
    setDraft(empty);
    setMaxPriceText('');
    setMinOrderText('');
    setMinPriceText('');
    setSortDraft('newest');
    onApply(empty);
    onChangeSort?.('newest');
    onClose();
  };
  const setMaxPriceFromTrack = (locationX: number) => {
    if (!rangeWidth) return;
    const value = Math.max(0, Math.min(100, Math.round((locationX / rangeWidth) * 100)));
    setMaxPriceText(String(value));
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View><Text style={styles.title}>{sheetTitle}</Text><Text style={styles.subtitle}>{t('catalog.title')}</Text></View>
            <Pressable accessibilityLabel={t('nav.previous')} accessibilityRole="button" onPress={onClose} style={styles.closeButton}><Ionicons color={colors.text} name="close" size={22} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionTitle}>{t('filters.flowerColor')}</Text>
            <View style={styles.chips}>{COLOR_OPTIONS.map((color) => <FilterChip key={color} label={color} onPress={() => toggleListValue('colors', color)} selected={draft.colors.includes(color)} />)}</View>
            <Text style={styles.sectionTitle}>{t('filters.flowerType')}</Text>
            <View style={styles.chips}>{categoryOptions.map((category) => <FilterChip key={category} label={category} onPress={() => toggleListValue('categoryNames', category)} selected={draft.categoryNames.includes(category)} />)}</View>
            <Text style={styles.sectionTitle}>{t('filters.supplier')}</Text>
            <View style={styles.chips}>{countryOptions.map((country) => <FilterChip key={country.value} label={country.label} onPress={() => toggleListValue('supplierCountries', country.value)} selected={draft.supplierCountries.includes(country.value)} />)}</View>
            <TextInput accessibilityLabel={t('filters.searchSupplier')} onChangeText={setSupplierSearch} placeholder={t('filters.searchSupplier')} placeholderTextColor={colors.mutedText} style={styles.searchInput} value={supplierSearch} />
            <View style={styles.chips}>{visibleSuppliers.map((supplier) => <FilterChip key={supplier.id} label={supplier.name} onPress={() => toggleSupplier(supplier)} selected={draft.supplierIds.includes(supplier.id)} />)}</View>
            <View style={styles.switchRow}><Text style={styles.switchLabel}>{t('filters.verifiedOnly')}</Text><Pressable accessibilityRole="switch" accessibilityState={{ checked: draft.verifiedOnly }} onPress={() => setDraft((current) => ({ ...current, verifiedOnly: !current.verifiedOnly }))} style={[styles.switch, draft.verifiedOnly && styles.switchActive]}><View style={[styles.switchThumb, draft.verifiedOnly && styles.switchThumbActive]} /></Pressable></View>
            <View style={styles.switchRow}><Text style={styles.switchLabel}>{t('filters.featuredOnly')}</Text><Pressable accessibilityRole="switch" accessibilityState={{ checked: draft.featuredOnly }} onPress={() => setDraft((current) => ({ ...current, featuredOnly: !current.featuredOnly }))} style={[styles.switch, draft.featuredOnly && styles.switchActive]}><View style={[styles.switchThumb, draft.featuredOnly && styles.switchThumbActive]} /></Pressable></View>
            <Text style={styles.sectionTitle}>{t('filters.priceRange')}</Text>
            <View style={styles.inputRow}><TextInput accessibilityLabel={t('filters.minimumPrice')} inputMode="decimal" keyboardType="decimal-pad" onChangeText={setMinPriceText} placeholder={t('filters.minimumPricePlaceholder')} placeholderTextColor={colors.mutedText} style={styles.fieldInput} value={minPriceText} /><Text style={styles.toText}>{t('filters.to')}</Text><TextInput accessibilityLabel={t('filters.maximumPrice')} inputMode="decimal" keyboardType="decimal-pad" onChangeText={setMaxPriceText} placeholder={t('filters.maximumPricePlaceholder')} placeholderTextColor={colors.mutedText} style={styles.fieldInput} value={maxPriceText} /></View>
            <Pressable accessibilityLabel="Maximum price range" accessibilityRole="adjustable" onLayout={(event) => setRangeWidth(event.nativeEvent.layout.width)} onPress={(event) => setMaxPriceFromTrack(event.nativeEvent.locationX)} style={styles.rangeTrack}><View style={[styles.rangeFill, { width: rangeFillWidth }]} /><View style={[styles.rangeThumb, { left: rangeFillWidth }]} /></Pressable><View style={styles.rangeLabels}><Text style={styles.helperText}>€0</Text><Text style={styles.helperText}>€100+</Text></View>
            <Text style={styles.sectionTitle}>{t('filters.productAttributes')}</Text>
            <View style={styles.switchRow}><Text style={styles.switchLabel}>{t('filters.inStockOnly')}</Text><Pressable accessibilityRole="switch" accessibilityState={{ checked: draft.inStockOnly }} onPress={() => setDraft((current) => ({ ...current, inStockOnly: !current.inStockOnly }))} style={[styles.switch, draft.inStockOnly && styles.switchActive]}><View style={[styles.switchThumb, draft.inStockOnly && styles.switchThumbActive]} /></Pressable></View>
            <TextInput accessibilityLabel={t('filters.minimumOrder')} inputMode="numeric" keyboardType="number-pad" onChangeText={setMinOrderText} placeholder={t('filters.minimumOrder')} placeholderTextColor={colors.mutedText} style={styles.searchInput} value={minOrderText} />
            <Text style={styles.helperText}>{t('filters.stemLength')}</Text><View style={styles.chips}>{STEM_OPTIONS.map((value) => <FilterChip key={value} label={value + ' cm'} onPress={() => toggleListValue('stemLengths', value)} selected={draft.stemLengths.includes(value)} />)}</View>
            <Text style={styles.helperText}>{t('filters.packSize')}</Text><View style={styles.chips}>{[...packOptions].map((value) => <FilterChip key={value} label={value + ' stems'} onPress={() => toggleListValue('packSizes', value)} selected={draft.packSizes.includes(value)} />)}</View>
            {onChangeSort ? <><Text style={styles.sectionTitle}>{t('filters.sortProducts')}</Text><View style={styles.chips}>{SORT_OPTIONS.map((option) => <FilterChip key={option.value} label={option.value === 'popular' ? t('sort.popular') : option.value === 'price-asc' ? t('sort.priceAsc') : option.value === 'price-desc' ? t('sort.priceDesc') : option.value === 'rating' ? t('sort.rating') : t('sort.newest')} onPress={() => setSortDraft(option.value)} selected={sortDraft === option.value} />)}</View></> : null}
          </ScrollView>
          <View style={styles.actions}><Pressable accessibilityRole="button" onPress={reset} style={({ pressed }) => [styles.resetButton, pressed && styles.pressed]}><Text style={styles.resetText}>{t('filters.reset')}</Text></Pressable><Pressable accessibilityRole="button" onPress={apply} style={({ pressed }) => [styles.applyButton, pressed && styles.pressed]}><Text style={styles.applyText}>{t('filters.apply')}</Text></Pressable></View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: colors.overlay, flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '92%', paddingHorizontal: spacing.lg, ...shadows.card },
  handle: { alignSelf: 'center', backgroundColor: colors.border, borderRadius: radius.pill, height: 4, marginTop: spacing.sm, width: 42 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.md },
  title: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.caption, color: colors.mutedText, marginTop: 2 },
  closeButton: { alignItems: 'center', height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  scrollContent: { paddingBottom: spacing.lg },
  sectionTitle: { ...typography.label, color: colors.text, marginBottom: spacing.sm, marginTop: spacing.lg },
  helperText: { ...typography.caption, color: colors.mutedText, marginBottom: spacing.xs, marginTop: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { alignItems: 'center', backgroundColor: colors.background, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, maxWidth: '100%', minHeight: 36, paddingHorizontal: spacing.md },
  chipSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  chipText: { ...typography.caption, color: colors.text, flexShrink: 1 },
  chipTextSelected: { color: colors.surface, fontWeight: '700' },
  searchInput: { backgroundColor: colors.background, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, color: colors.text, fontFamily, fontSize: 15, minHeight: 46, marginBottom: spacing.sm, paddingHorizontal: spacing.md },
  switchRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 48 },
  switchLabel: { ...typography.body, color: colors.text, flex: 1 },
  switch: { backgroundColor: colors.border, borderRadius: radius.pill, height: 28, justifyContent: 'center', padding: 3, width: 48 },
  switchActive: { backgroundColor: colors.primary },
  switchThumb: { backgroundColor: colors.surface, borderRadius: radius.pill, height: 22, width: 22 },
  switchThumbActive: { alignSelf: 'flex-end' },
  inputRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  fieldInput: { backgroundColor: colors.background, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, color: colors.text, flex: 1, fontFamily, minHeight: 46, paddingHorizontal: spacing.md },
  toText: { ...typography.caption, color: colors.mutedText },
  rangeTrack: { backgroundColor: colors.border, borderRadius: radius.pill, height: 5, marginTop: spacing.md, overflow: 'hidden' },
  rangeFill: { backgroundColor: colors.primary, borderRadius: radius.pill, height: '100%', width: '72%' },
  rangeThumb: { backgroundColor: colors.primaryDark, borderColor: colors.surface, borderRadius: radius.pill, borderWidth: 2, height: 16, marginLeft: -8, marginTop: -5, position: 'absolute', width: 16 },
  rangeLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  actions: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1, flexDirection: 'row', gap: spacing.md, paddingTop: spacing.md },
  resetButton: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, justifyContent: 'center', minHeight: 50, paddingHorizontal: spacing.md },
  resetText: { ...typography.label, color: colors.text },
  applyButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, flex: 1, justifyContent: 'center', minHeight: 50 },
  applyText: { ...typography.label, color: colors.surface },
  pressed: { opacity: 0.7 },
});
