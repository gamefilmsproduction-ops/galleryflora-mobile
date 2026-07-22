import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/src/constants/theme';

type ProductGridSkeletonProps = {
  columns: number;
  cardWidth: number;
};

export function ProductGridSkeleton({ cardWidth, columns }: ProductGridSkeletonProps) {
  return (
    <View accessibilityLabel="Loading products" style={styles.grid}>
      {Array.from({ length: columns * 2 }, (_, index) => (
        <View key={index} style={[styles.card, { width: cardWidth }]}>
          <View style={styles.image} />
          <View style={styles.body}>
            <View style={styles.lineWide} />
            <View style={styles.lineMedium} />
            <View style={styles.lineShort} />
            <View style={styles.button} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, flexDirection: 'row', height: 244, overflow: 'hidden' },
  image: { backgroundColor: colors.border, height: '100%', width: '42%' },
  body: { flex: 1, gap: spacing.sm, padding: spacing.md },
  lineWide: { backgroundColor: colors.border, borderRadius: radius.pill, height: 13, width: '86%' },
  lineMedium: { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, height: 11, width: '62%' },
  lineShort: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, height: 17, width: '46%' },
  button: { backgroundColor: colors.primarySoft, borderRadius: radius.md, height: 44, marginTop: spacing.sm },
});
