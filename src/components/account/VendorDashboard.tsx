import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/src/components/Screen';
import { AccountHeader } from '@/src/components/account/AccountHeader';
import { AccountMenuCard } from '@/src/components/account/AccountMenuCard';
import { AccountScreenHeader } from '@/src/components/account/AccountScreenHeader';
import { colors, spacing, typography } from '@/src/constants/theme';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n } from '@/src/i18n';

export function VendorDashboard() {
  const { signOut, store, user } = useAuth();
  const { t } = useI18n();
  if (!user) return null;
  const logout = async () => { await signOut(); router.replace('/login' as never); };
  const openStorePreview = () => { if (store) router.push(`/supplier/${store.id}` as never); };

  return (
    <Screen>
      <AccountScreenHeader showBack={false} titleKey="account.title" />
      <AccountHeader onLogout={() => void logout()} store={store} user={user} />
      <Text style={styles.heading}>{t('account.vendorPreview')}</Text>
      <Text style={styles.subtitle}>{t('account.vendorPreviewDescription')}</Text>
      <View style={styles.menu}>
        <AccountMenuCard description={t('account.ordersReadOnlyDescription')} icon="receipt-outline" onPress={() => router.push('/account/orders' as never)} title={t('account.menu.orders')} />
        <AccountMenuCard description={t('account.productsReadOnlyDescription')} icon="cube-outline" onPress={() => router.push('/account/products' as never)} title={t('account.menu.products')} />
        <AccountMenuCard description={t('account.messagesPlaceholder')} disabled icon="chatbubble-ellipses-outline" title={t('account.menu.messages')} />
        <AccountMenuCard description={store ? t('account.storePlaceholder') : t('account.noStore')} disabled={!store} icon="storefront-outline" onPress={openStorePreview} title={t('account.menu.store')} />
        <AccountMenuCard description={t('account.reviewsPlaceholder')} disabled icon="star-outline" title={t('account.menu.reviews')} />
        <AccountMenuCard description={t('account.analyticsPlaceholder')} disabled icon="analytics-outline" title={t('account.menu.analytics')} />
        <AccountMenuCard description={t('account.settingsPlaceholder')} disabled icon="settings-outline" title={t('account.menu.settings')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.h2, color: colors.text, marginTop: spacing.xl },
  subtitle: { ...typography.body, color: colors.mutedText, marginTop: spacing.xs },
  menu: { gap: spacing.sm, marginTop: spacing.md },
});
