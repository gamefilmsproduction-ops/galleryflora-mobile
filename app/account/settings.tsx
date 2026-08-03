import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';

export default function AccountSettingsScreen() {
  return <AccountRouteShell descriptionKey="account.settingsPlaceholder" requiredRole="vendor" titleKey="account.menu.settings" workspaceTab="more" />;
}
