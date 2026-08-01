import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import type { AppVariation, AppVariationAttribute } from '@/src/types/models';
import { useI18n } from '@/src/i18n';

type VariationSelectorProps = {
  attributes: AppVariationAttribute[];
  variations: AppVariation[];
  selectedAttributes: Record<string, string>;
  onSelect: (key: string, value: string) => void;
  status: 'idle' | 'loading' | 'success' | 'error';
  message: string | null;
  onRetry: () => void;
};

function displayOption(value: string): string {
  return value.replace(/(\d)\s*cm\b/i, '$1 cm');
}

export function VariationSelector({
  attributes,
  message,
  onRetry,
  onSelect,
  selectedAttributes,
  status,
  variations,
}: VariationSelectorProps) {
  const { t } = useI18n();
  if (status === 'loading') {
    return (
      <View accessibilityLabel={t('product.selectOptions')} style={styles.loadingRow}>
        <View style={styles.loadingDot} />
        <Text style={styles.helperText}>{t('product.loadingOptions')}</Text>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View style={styles.errorRow}>
        <Text style={styles.errorText}>{message ?? t('common.apiUnavailable')}</Text>
        <Pressable accessibilityRole="button" onPress={onRetry} style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}>
          <Text style={styles.retryText}>{t('common.retry')}</Text>
        </Pressable>
      </View>
    );
  }

  if (!attributes.length) {
    return <Text style={styles.errorText}>{t('product.selectOptions')}</Text>;
  }

  const optionAvailable = (attributeKey: string, option: string) => variations.some((variation) => {
    if (!variation.isInStock || !variation.isPurchasable) return false;
    return attributes.every((attribute) => {
      const expected = attribute.key === attributeKey ? option : selectedAttributes[attribute.key];
      return !expected || variation.selectedAttributes[attribute.key] === expected;
    });
  });

  return (
    <View accessibilityLabel={t('product.selectOptions')} style={styles.container}>
      <View style={styles.headingRow}>
        <Text style={styles.title}>{t('product.selectOptions')}</Text>
        <View style={styles.requiredBadge}><Text style={styles.requiredText}>{t('filters.apply')}</Text></View>
      </View>
      {attributes.map((attribute) => (
        <View key={attribute.key} style={styles.attributeGroup}>
          <Text style={styles.label}>{attribute.name}</Text>
          <View style={styles.options}>
            {attribute.options.map((option) => {
              const selected = selectedAttributes[attribute.key] === option;
              const available = optionAvailable(attribute.key, option);
              return (
                <Pressable
                  accessibilityLabel={`${attribute.name} ${displayOption(option)}${available ? '' : ', unavailable'}`}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !available, selected }}
                  disabled={!available}
                  key={option}
                  onPress={() => onSelect(attribute.key, option)}
                  style={({ pressed }) => [
                    styles.option,
                    selected && styles.optionSelected,
                    !available && styles.optionDisabled,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.optionText, selected && styles.optionTextSelected, !available && styles.optionTextDisabled]}>
                    {displayOption(option)}
                  </Text>
                  {selected ? <Ionicons color={colors.surface} name="checkmark" size={15} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.xl, padding: spacing.lg },
  headingRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  title: { ...typography.h2, color: colors.text, fontSize: 18, lineHeight: 24 },
  requiredBadge: { backgroundColor: colors.accentSoft, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  requiredText: { ...typography.caption, color: colors.danger, fontWeight: '700' },
  attributeGroup: { marginTop: spacing.lg },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.sm },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: { alignItems: 'center', backgroundColor: colors.background, borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.lg },
  optionSelected: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  optionDisabled: { backgroundColor: colors.surfaceMuted, opacity: 0.48 },
  optionText: { ...typography.label, color: colors.text },
  optionTextSelected: { color: colors.surface },
  optionTextDisabled: { color: colors.mutedText },
  loadingRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  loadingDot: { backgroundColor: colors.primary, borderRadius: radius.pill, height: 10, width: 10 },
  helperText: { ...typography.body, color: colors.mutedText },
  errorRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  errorText: { ...typography.caption, color: colors.danger, flex: 1, marginTop: spacing.lg },
  retryButton: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, minHeight: layout.minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.lg },
  retryText: { ...typography.label, color: colors.text },
  pressed: { opacity: 0.68, transform: [{ scale: 0.97 }] },
});
