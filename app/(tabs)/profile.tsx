import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';

export default function ProfileScreen() {
  return (
    <Screen>
      <EmptyState
        description="Account, company and locale settings will be connected after the catalog flow."
        icon="person-circle-outline"
        title="Business profile"
      />
    </Screen>
  );
}
