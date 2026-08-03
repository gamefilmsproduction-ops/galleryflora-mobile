import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AuthenticatedUser, DokanStore } from '@/src/auth';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';

type AccountHeaderProps = {
  onLogout: () => void;
  onSettings?: () => void;
  store: DokanStore | null;
  user: AuthenticatedUser;
};

export function AccountHeader({ onLogout, onSettings, store, user }: AccountHeaderProps) {
  const { t } = useI18n();
  const primaryName = store?.name || user.displayName;
  const secondaryName = user.email || user.username;

  return (
    <View style={styles.wrap}>
      <View style={styles.identity}>
        {user.avatarUrl ? (
          <Image accessibilityLabel={`${user.displayName} avatar`} contentFit="cover" source={user.avatarUrl} style={styles.avatar} />
        ) : (
            <View style={styles.avatarFallback}><Ionicons color={colors.primaryDark} name="storefront-outline" size={24} /></View>
        )}
        <View style={styles.copy}>
          <View style={styles.nameRow}>
            <Text numberOfLines={1} style={styles.name}>{primaryName}</Text>
            {user.accountType === 'vendor' || user.isVendor ? <View style={styles.vendorBadge}><Text style={styles.vendorBadgeText}>{t('account.vendor')}</Text></View> : null}
          </View>
          <Text numberOfLines={1} style={styles.email}>{secondaryName}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        {onSettings ? (
          <Pressable accessibilityLabel={t('account.menu.settings')} accessibilityRole="button" onPress={onSettings} style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}>
            <Ionicons color={colors.primaryDark} name="settings-outline" size={18} />
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" onPress={onLogout} style={({ pressed }) => [styles.logout, pressed && styles.pressed]}>
          <Ionicons color={colors.danger} name="log-out-outline" size={17} />
          <Text style={styles.logoutText}>{t('account.logout')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, flexDirection: 'row', gap: spacing.md, marginTop: spacing.md, padding: spacing.md, width: '100%' },
  identity: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: spacing.md, minWidth: 0 },
  avatar: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, height: 50, width: 50 },
  avatarFallback: { alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.pill, height: 50, justifyContent: 'center', width: 50 },
  copy: { flex: 1, minWidth: 0 },
  nameRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, minWidth: 0 },
  name: { ...typography.h2, color: colors.text, flexShrink: 1, fontSize: 18, lineHeight: 23 },
  email: { ...typography.caption, color: colors.mutedText, marginTop: 2 },
  vendorBadge: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  vendorBadgeText: { ...typography.caption, color: colors.primaryDark, fontSize: 11, fontWeight: '700' },
  actions: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  iconAction: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, height: layout.minTouchTarget, justifyContent: 'center', width: layout.minTouchTarget },
  logout: { alignItems: 'center', borderColor: colors.danger, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.sm },
  logoutText: { ...typography.caption, color: colors.danger, fontWeight: '700' },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
});
