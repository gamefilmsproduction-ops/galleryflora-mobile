import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/src/components/AppHeader';
import { Screen } from '@/src/components/Screen';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useAuth } from '@/src/context/AuthContext';

export default function AccountScreen() {
  const { isAuthenticated, isLoading, signOut, store, user } = useAuth();

  useEffect(() => {
    if (!isLoading && (!isAuthenticated || !user)) router.replace('/login' as never);
  }, [isAuthenticated, isLoading, user]);

  if (isLoading) return <Screen><View style={styles.loading}><ActivityIndicator color={colors.primaryDark} /></View></Screen>;
  if (!isAuthenticated || !user) return <Screen><View style={styles.loading}><ActivityIndicator color={colors.primaryDark} /></View></Screen>;

  const role = user.roles.length ? user.roles.join(', ') : '—';
  const accountType = user.accountType.charAt(0).toUpperCase() + user.accountType.slice(1);

  const logout = async () => {
    await signOut();
    router.replace('/login' as never);
  };

  return (
    <Screen>
      <AppHeader />
      <View style={styles.header}>
        {user.avatarUrl ? <Image accessibilityLabel={`${user.displayName} avatar`} source={{ uri: user.avatarUrl }} style={styles.avatar} /> : <View style={styles.avatarFallback}><Ionicons color={colors.primaryDark} name="person" size={34} /></View>}
        <Text style={styles.title}>{user.displayName}</Text>
        <Text style={styles.email}>{user.email}</Text>
      </View>
      <View style={styles.card}>
        <InfoRow label="Account type" value={accountType} />
        <InfoRow label="WordPress role" value={role} />
        {user.accountType === 'vendor' && store ? <InfoRow label="Store" value={store.name} /> : null}
      </View>
      <Pressable accessibilityRole="button" onPress={logout} style={({ pressed }) => [styles.logout, pressed && styles.pressed]}>
        <Ionicons color={colors.danger} name="log-out-outline" size={20} />
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>
    </Screen>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  header: { alignItems: 'center', paddingVertical: spacing.xl },
  avatar: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, height: 88, width: 88 },
  avatarFallback: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.pill, height: 88, justifyContent: 'center', width: 88 },
  title: { ...typography.h1, color: colors.text, marginTop: spacing.md, textAlign: 'center' },
  email: { ...typography.body, color: colors.mutedText, marginTop: spacing.xs },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, paddingHorizontal: spacing.lg },
  infoRow: { alignItems: 'center', borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 54 },
  infoRowLast: {},
  infoLabel: { ...typography.body, color: colors.mutedText },
  infoValue: { ...typography.label, color: colors.text, flexShrink: 1, marginLeft: spacing.md, textAlign: 'right' },
  logout: { alignItems: 'center', borderColor: colors.danger, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.sm, justifyContent: 'center', marginTop: spacing.xl, minHeight: layout.minTouchTarget },
  logoutText: { ...typography.label, color: colors.danger },
  pressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
});
