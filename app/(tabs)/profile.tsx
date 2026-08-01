import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { Screen } from '@/src/components/Screen';
import { colors } from '@/src/constants/theme';
import { useAuth } from '@/src/context/AuthContext';

export default function ProfileScreen() {
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) router.replace((isAuthenticated ? '/account' : '/login') as never);
  }, [isAuthenticated, isLoading]);

  return <Screen><View style={styles.loading}><ActivityIndicator color={colors.primaryDark} /></View></Screen>;
}

const styles = StyleSheet.create({ loading: { alignItems: 'center', flex: 1, justifyContent: 'center' } });
