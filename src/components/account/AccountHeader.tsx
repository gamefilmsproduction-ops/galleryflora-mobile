import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AuthenticatedUser, DokanStore } from '@/src/auth';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';

type AccountHeaderProps = {
  onLogout: () => void;
  store: DokanStore | null;
  user: AuthenticatedUser;
};

export function AccountHeader({ onLogout, store, user }: AccountHeaderProps) {
  const { t } = useI18n();
  const role = user.roles.length ? user.roles.join(', ') : t('account.role');
  const accountType = user.accountType === 'vendor' ? t('account.vendor') : user.accountType === 'buyer' ? t('account.buyer') : user.accountType;

  return (
    <View style={styles.wrap}>
      <View style={styles.identity}>
        {user.avatarUrl ? (
          <Image accessibilityLabel={`${user.displayName} avatar`} contentFit="cover" source={user.avatarUrl} style={styles.avatar} />
        ) : (
          <View style={styles.avatarFallback}><Ionicons color={colors.primaryDark} name="person" size={32} /></View>
        )}
        <View style={styles.copy}>
          <Text style={styles.eyebrow}>{t('account.welcome')}</Text>
          <Text style={styles.name}>{user.displayName}</Text>
          <Text style={styles.email}>{user.email || user.username}</Text>
        </View>
      </View>
      <View style={styles.metaRow}>
        <View style={styles.meta}><Text style={styles.metaLabel}>{t('account.accountType')}</Text><Text style={styles.metaValue}>{accountType}</Text></View>
        <View style={styles.meta}><Text style={styles.metaLabel}>{t('account.role')}</Text><Text style={styles.metaValue} numberOfLines={1}>{role}</Text></View>
        {store ? <View style={styles.meta}><Text style={styles.metaLabel}>{t('account.store')}</Text><Text style={styles.metaValue} numberOfLines={1}>{store.name}</Text></View> : null}
      </View>
      <Pressable accessibilityRole="button" onPress={onLogout} style={({ pressed }) => [styles.logout, pressed && styles.pressed]}>
        <Ionicons color={colors.danger} name="log-out-outline" size={18} />
        <Text style={styles.logoutText}>{t('account.logout')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.lg, padding: spacing.lg, width: '100%' },
  identity: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  avatar: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, height: 72, width: 72 },
  avatarFallback: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.pill, height: 72, justifyContent: 'center', width: 72 },
  copy: { flex: 1, minWidth: 0 },
  eyebrow: { ...typography.caption, color: colors.primaryDark, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  name: { ...typography.h2, color: colors.text, marginTop: spacing.xs },
  email: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  metaRow: { borderTopColor: colors.border, borderTopWidth: 1, flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg, paddingTop: spacing.md },
  meta: { flex: 1, minWidth: 0 },
  metaLabel: { ...typography.caption, color: colors.mutedText },
  metaValue: { ...typography.label, color: colors.text, marginTop: spacing.xs },
  logout: { alignItems: 'center', alignSelf: 'flex-start', borderColor: colors.danger, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, marginTop: spacing.lg, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  logoutText: { ...typography.label, color: colors.danger },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
});
