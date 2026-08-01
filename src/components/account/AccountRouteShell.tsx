import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AppHeader } from '@/src/components/AppHeader';
import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';
import { AccountLoadingState } from '@/src/components/account/AccountLoadingState';
import type { AuthenticatedUser } from '@/src/auth';
import { colors, spacing, typography } from '@/src/constants/theme';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n, type TranslationKey } from '@/src/i18n';

type AccountRole = 'buyer' | 'vendor';

type AccountRouteShellProps = {
  children?: ReactNode;
  descriptionKey: TranslationKey;
  requiredRole?: AccountRole;
  titleKey: TranslationKey;
};

function isVendor(user: AuthenticatedUser) {
  return user.accountType === 'vendor' || user.isVendor || user.roles.some((role) => ['seller', 'vendor'].includes(role.toLowerCase()));
}

export function AccountRouteShell({ children, descriptionKey, requiredRole, titleKey }: AccountRouteShellProps) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { t } = useI18n();

  useEffect(() => {
    if (!isLoading && (!isAuthenticated || !user)) router.replace('/login' as never);
  }, [isAuthenticated, isLoading, user]);

  if (isLoading || !isAuthenticated || !user) return <AccountLoadingState />;
  const allowed = !requiredRole || (requiredRole === 'vendor' ? isVendor(user) : !isVendor(user));
  if (!allowed) {
    return (
      <Screen>
        <AppHeader />
        <EmptyState
          actionLabel={t('account.backToAccount')}
          description={t('account.accessDeniedDescription')}
          icon="lock-closed-outline"
          onAction={() => router.replace('/account' as never)}
          title={t('account.accessDeniedTitle')}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <AppHeader />
      <Text style={styles.title}>{t(titleKey)}</Text>
      <Text style={styles.description}>{t(descriptionKey)}</Text>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.h1, color: colors.text, marginTop: spacing.xl },
  description: { ...typography.body, color: colors.mutedText, marginTop: spacing.sm },
});
