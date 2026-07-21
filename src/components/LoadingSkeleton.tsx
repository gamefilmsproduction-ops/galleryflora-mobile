import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/src/constants/theme';

export function LoadingSkeleton() {
  return (
    <View accessibilityLabel="Loading catalog" style={styles.container}>
      {[0, 1, 2].map((item) => (
        <View key={item} style={styles.row}>
          <View style={styles.thumbnail} />
          <View style={styles.lines}>
            <View style={styles.lineWide} />
            <View style={styles.lineShort} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  row: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
  },
  thumbnail: {
    backgroundColor: colors.border,
    borderRadius: radius.md,
    height: 60,
    width: 60,
  },
  lines: { flex: 1, gap: spacing.sm },
  lineWide: { backgroundColor: colors.border, borderRadius: radius.pill, height: 12, width: '72%' },
  lineShort: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, height: 10, width: '42%' },
});
