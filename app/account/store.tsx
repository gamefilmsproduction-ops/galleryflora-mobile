import { router } from 'expo-router';

import { AccountMenuCard } from '@/src/components/account/AccountMenuCard';
import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n } from '@/src/i18n';

export default function AccountStoreScreen() {
  const { store } = useAuth();
  const { t } = useI18n();
  return (
    <AccountRouteShell descriptionKey="account.storePlaceholder" requiredRole="vendor" titleKey="account.menu.store" workspaceTab="store">
      <AccountMenuCard
        description={store ? store.name : t('account.noStore')}
        disabled={!store}
        icon="storefront-outline"
        onPress={() => { if (store) router.push(`/supplier/${store.id}` as never); }}
        title={t('account.publicStore')}
      />
    </AccountRouteShell>
  );
}
