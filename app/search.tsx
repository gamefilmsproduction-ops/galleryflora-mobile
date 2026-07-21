import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';

export default function SearchScreen() {
  return (
    <Screen>
      <EmptyState
        description="Product search will be connected to the Store API in Step 3."
        icon="search-outline"
        title="Search flowers"
      />
    </Screen>
  );
}
