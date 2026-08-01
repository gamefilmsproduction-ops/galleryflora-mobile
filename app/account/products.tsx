import { router } from 'expo-router';

import { AccountMenuCard } from '@/src/components/account/AccountMenuCard';
import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n } from '@/src/i18n';

export default function AccountProductsScreen() {
  const { store } = useAuth();
  const { t } = useI18n();
  return (
    <AccountRouteShell descriptionKey="account.productsPlaceholder" requiredRole="vendor" titleKey="account.menu.products">
      <AccountMenuCard
        description={store ? t('account.storePlaceholder') : t('account.noStore')}
        disabled={!store}
        icon="storefront-outline"
        onPress={() => { if (store) router.push(`/supplier/${store.id}` as never); }}
        title={t('account.menu.store')}
      />
    </AccountRouteShell>
  );
}
