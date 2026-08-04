import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';

import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';
import { AccountLoadingState } from '@/src/components/account/AccountLoadingState';
import { AccountScreenHeader } from '@/src/components/account/AccountScreenHeader';
import { SellerWorkspaceNav, type SellerWorkspaceTab } from '@/src/components/account/SellerWorkspaceNav';
import type { AuthenticatedUser } from '@/src/auth';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n, type TranslationKey } from '@/src/i18n';

type AccountRole = 'buyer' | 'vendor';

type AccountRouteShellProps = {
  children?: ReactNode;
  descriptionKey: TranslationKey;
  hideDescription?: boolean;
  requiredRole?: AccountRole;
  title?: string;
  titleKey: TranslationKey;
  workspaceTab?: SellerWorkspaceTab;
};

function isVendor(user: AuthenticatedUser) {
  return user.accountType === 'vendor' || user.isVendor || user.roles.some((role) => ['seller', 'vendor'].includes(role.toLowerCase()));
}

export function AccountRouteShell({ children, descriptionKey, hideDescription = false, requiredRole, title, titleKey, workspaceTab = 'more' }: AccountRouteShellProps) {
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
        <AccountScreenHeader showBack title={title} titleKey={titleKey} />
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
    <Screen bottomBar={isVendor(user) ? <SellerWorkspaceNav active={workspaceTab} /> : undefined}>
      <AccountScreenHeader showBack subtitleKey={hideDescription ? undefined : descriptionKey} title={title} titleKey={titleKey} />
      {children}
    </Screen>
  );
}
