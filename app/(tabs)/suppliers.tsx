import { EmptyState } from '@/src/components/EmptyState';
import { Screen } from '@/src/components/Screen';

export default function SuppliersScreen() {
  return (
    <Screen>
      <EmptyState
        description="Supplier discovery and profiles are planned for the next product iteration."
        icon="storefront-outline"
        title="Suppliers"
      />
    </Screen>
  );
}
