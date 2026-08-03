import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';

export default function AccountMessagesScreen() {
  return <AccountRouteShell descriptionKey="account.messagesPlaceholder" requiredRole="vendor" titleKey="account.menu.messages" workspaceTab="more" />;
}
