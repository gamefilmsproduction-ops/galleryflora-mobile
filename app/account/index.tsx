import { router } from 'expo-router';
import { useEffect } from 'react';

import { AccountLoadingState } from '@/src/components/account/AccountLoadingState';
import { BuyerDashboard } from '@/src/components/account/BuyerDashboard';
import { VendorDashboard } from '@/src/components/account/VendorDashboard';
import { useAuth } from '@/src/context/AuthContext';

export default function AccountScreen() {
  const { isAuthenticated, isLoading, user } = useAuth();

  useEffect(() => {
    if (!isLoading && (!isAuthenticated || !user)) router.replace('/login' as never);
  }, [isAuthenticated, isLoading, user]);

  if (isLoading || !isAuthenticated || !user) return <AccountLoadingState />;

  const vendor = user.accountType === 'vendor'
    || user.isVendor
    || user.roles.some((role) => ['seller', 'vendor'].includes(role.toLowerCase()));

  return vendor ? <VendorDashboard /> : <BuyerDashboard />;
}
