import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';

type HeroBannerProps = {
  imageUrl?: string;
  isWide: boolean;
  onAction: () => void;
};

export function HeroBanner({ imageUrl, isWide, onAction }: HeroBannerProps) {
  const copy = (
    <View style={[styles.copy, isWide && styles.copyWide]}>
      <Text style={styles.eyebrow}>INTERNATIONAL FLOWER MARKETPLACE</Text>
      <Text style={[styles.title, !isWide && styles.titleCompact]}>Fresh flowers from trusted suppliers</Text>
      <Text style={styles.description}>
        Source wholesale flowers directly from verified growers, compare transparent pricing and plan international delivery.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onAction}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
        <Text style={styles.actionText}>Explore catalog</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={[styles.banner, isWide && styles.bannerWide]}>
      {copy}
      <View style={[styles.visual, isWide && styles.visualWide]}>
        {imageUrl ? (
          <Image
            accessibilityLabel="Fresh wholesale flowers"
            cachePolicy="memory-disk"
            contentFit="cover"
            contentPosition="center"
            source={imageUrl}
            style={styles.image}
            transition={220}
          />
        ) : (
          <View style={styles.visualFallback} />
        )}
        <View style={styles.imageOverlay} />
        <View style={styles.deliveryBadge}>
          <Text style={styles.deliveryValue}>14 countries</Text>
          <Text style={styles.deliveryLabel}>International supply network</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.primaryDark,
    borderRadius: radius.xl,
    marginTop: spacing.lg,
    overflow: 'hidden',
  },
  bannerWide: { flexDirection: 'row', minHeight: 390 },
  copy: { padding: spacing.lg },
  copyWide: { flex: 1.08, justifyContent: 'center', padding: spacing.xxxl },
  eyebrow: { ...typography.caption, color: colors.mint, fontWeight: '800', letterSpacing: 1.2 },
  title: { ...typography.display, color: colors.surface, fontSize: 42, lineHeight: 48, marginTop: spacing.md, maxWidth: 580 },
  titleCompact: { fontSize: 28, lineHeight: 34 },
  description: { ...typography.body, color: colors.onDarkMuted, marginTop: spacing.md, maxWidth: 560 },
  action: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    justifyContent: 'center',
    marginTop: spacing.lg,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.xl,
  },
  actionText: { ...typography.label, color: colors.primaryDark },
  pressed: { opacity: 0.75 },
  visual: { height: 190, position: 'relative' },
  visualWide: { flex: 0.92, height: 'auto', minHeight: 390 },
  image: { height: '100%', width: '100%' },
  visualFallback: { backgroundColor: colors.primary, flex: 1 },
  imageOverlay: { backgroundColor: colors.overlay, bottom: 0, left: 0, opacity: 0.26, position: 'absolute', right: 0, top: 0 },
  deliveryBadge: {
    backgroundColor: colors.surfaceOverlay,
    borderRadius: radius.lg,
    bottom: spacing.lg,
    left: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    position: 'absolute',
  },
  deliveryValue: { ...typography.label, color: colors.text },
  deliveryLabel: { ...typography.caption, color: colors.mutedText, marginTop: 2 },
});
