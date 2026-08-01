import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';
import type { AppCategory } from '@/src/types/models';

type CategoryCardProps = {
  category: AppCategory;
  onPress: () => void;
  width?: number;
};

export function CategoryCard({ category, onPress, width = 152 }: CategoryCardProps) {
  const { t } = useI18n();

  return (
    <Pressable
      accessibilityLabel={`${category.name}, ${t('home.viewProducts').toLocaleLowerCase()}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}>
      <View style={styles.imageWrap}>
        {category.image ? (
          <Image
            accessibilityLabel={category.image.alt || category.name}
            cachePolicy="memory-disk"
            contentFit="cover"
            source={category.image.thumbnailUrl || category.image.url}
            style={styles.image}
            transition={180}
          />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons color={colors.primaryDark} name="flower-outline" size={28} />
          </View>
        )}
      </View>
      <View style={styles.copy}>
        <Text numberOfLines={2} style={styles.name}>{category.name}</Text>
        <View style={styles.viewRow}>
          <Text style={styles.viewText}>{t('home.viewProducts')}</Text>
          <Ionicons color={colors.primaryDark} name="arrow-forward" size={14} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    height: 184,
    overflow: 'hidden',
    ...shadows.card,
  },
  pressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
  imageWrap: { backgroundColor: colors.primarySoft, height: 96, width: '100%' },
  image: { height: '100%', width: '100%' },
  placeholder: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  copy: {
    flex: 1,
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  name: { ...typography.label, color: colors.text },
  viewRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  viewText: { ...typography.caption, color: colors.primaryDark, fontSize: 11 },
});
