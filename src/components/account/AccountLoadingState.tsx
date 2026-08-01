import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Screen } from '@/src/components/Screen';
import { colors } from '@/src/constants/theme';

export function AccountLoadingState() {
  return (
    <Screen>
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primaryDark} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: 320 },
});
