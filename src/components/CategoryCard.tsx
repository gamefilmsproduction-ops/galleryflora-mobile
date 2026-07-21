import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, shadows, spacing, typography } from '@/src/constants/theme';
import type { AppCategory } from '@/src/types/models';

type CategoryCardProps = {
  category: AppCategory;
  onPress: () => void;
};

export function CategoryCard({ category, onPress }: CategoryCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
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
        <Ionicons color={colors.primaryDark} name="arrow-forward-circle" size={20} />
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
    overflow: 'hidden',
    width: 152,
    ...shadows.card,
  },
  pressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
  imageWrap: { backgroundColor: colors.primarySoft, height: 88, width: '100%' },
  image: { height: '100%', width: '100%' },
  placeholder: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  copy: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 62,
    padding: spacing.md,
  },
  name: { ...typography.label, color: colors.text, flex: 1 },
});
