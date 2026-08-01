import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';

export default function AccountAddressesScreen() {
  return <AccountRouteShell descriptionKey="account.addressesPlaceholder" requiredRole="buyer" titleKey="account.menu.addresses" />;
}
