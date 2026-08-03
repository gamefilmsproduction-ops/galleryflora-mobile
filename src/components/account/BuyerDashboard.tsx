import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/src/components/Screen';
import { AccountHeader } from '@/src/components/account/AccountHeader';
import { AccountMenuCard } from '@/src/components/account/AccountMenuCard';
import { AccountScreenHeader } from '@/src/components/account/AccountScreenHeader';
import { colors, spacing, typography } from '@/src/constants/theme';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n } from '@/src/i18n';

export function BuyerDashboard() {
  const { signOut, store, user } = useAuth();
  const { t } = useI18n();
  if (!user) return null;
  const logout = async () => { await signOut(); router.replace('/login' as never); };

  return (
    <Screen>
      <AccountScreenHeader showBack={false} titleKey="account.title" />
      <AccountHeader onLogout={() => void logout()} store={store} user={user} />
      <Text style={styles.heading}>{t('account.profileSummary')}</Text>
      <View style={styles.menu}>
        <AccountMenuCard description={t('account.ordersDescription')} icon="receipt-outline" onPress={() => router.push('/account/orders' as never)} title={t('account.menu.orders')} />
        <AccountMenuCard description={t('account.addressesDescription')} icon="location-outline" onPress={() => router.push('/account/addresses' as never)} title={t('account.menu.addresses')} />
        <AccountMenuCard description={t('account.menu.favoritesDescription')} icon="heart-outline" onPress={() => router.push('/favorites')} title={t('account.menu.favorites')} />
        <AccountMenuCard description={t('account.detailsDescription')} icon="person-circle-outline" onPress={() => router.push('/account/details' as never)} title={t('account.menu.details')} />
        <AccountMenuCard description={t('account.supportPlaceholder')} disabled icon="help-circle-outline" title={t('account.menu.support')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.h2, color: colors.text, marginTop: spacing.xl },
  menu: { gap: spacing.sm, marginTop: spacing.md },
});
