import { CatalogMarketplace } from '@/src/components/CatalogMarketplace';
import { Screen } from '@/src/components/Screen';

export default function CatalogScreen() {
  return (
    <Screen scroll={false}>
      <CatalogMarketplace />
    </Screen>
  );
}
