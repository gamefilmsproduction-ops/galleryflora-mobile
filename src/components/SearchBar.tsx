import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, fontFamily, layout, radius, spacing, typography } from '@/src/constants/theme';

type SearchBarProps = {
  placeholder?: string;
  value?: string;
  onChangeText?: (value: string) => void;
  onPress?: () => void;
  onSubmit?: () => void;
};

export function SearchBar({
  onChangeText,
  onPress,
  onSubmit,
  placeholder = 'Search products',
  value = '',
}: SearchBarProps) {
  if (onPress) {
    return (
      <Pressable
        accessibilityLabel={placeholder}
        accessibilityRole="search"
        onPress={onPress}
        style={({ pressed }) => [styles.container, pressed && styles.pressed]}>
        <Ionicons color={colors.mutedText} name="search-outline" size={21} />
        <Text style={styles.placeholder}>{placeholder}</Text>
        <Ionicons color={colors.primaryDark} name="arrow-forward" size={19} />
      </Pressable>
    );
  }

  return (
    <View accessibilityRole="search" style={styles.container}>
      <Ionicons color={colors.mutedText} name="search-outline" size={21} />
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedText}
        returnKeyType="search"
        style={styles.input}
        value={value}
      />
      {value ? (
        <Pressable
          accessibilityLabel="Clear search"
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => onChangeText?.('')}
          style={styles.clearButton}>
          <Ionicons color={colors.mutedText} name="close-circle" size={20} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  placeholder: {
    ...typography.body,
    color: colors.mutedText,
    flex: 1,
  },
  input: {
    color: colors.text,
    flex: 1,
    fontFamily,
    fontSize: 16,
    minHeight: layout.minTouchTarget,
    paddingVertical: 0,
  },
  clearButton: {
    alignItems: 'center',
    height: layout.minTouchTarget,
    justifyContent: 'center',
    width: layout.minTouchTarget,
  },
  pressed: { backgroundColor: colors.primarySoft, opacity: 0.82, transform: [{ scale: 0.995 }] },
});
