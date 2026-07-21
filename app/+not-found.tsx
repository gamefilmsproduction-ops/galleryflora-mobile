import { router } from 'expo-router';

import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';

export default function NotFoundScreen() {
  return (
    <Screen>
      <EmptyState
        actionLabel="Back to home"
        description="The requested screen does not exist."
        icon="compass-outline"
        onAction={() => router.replace('/')}
        title="Page not found"
      />
    </Screen>
  );
}
