import { FavoritesMarketplace } from '@/src/components/FavoritesMarketplace';
import { Screen } from '@/src/components/Screen';

export default function FavoritesScreen() {
  return (
    <Screen scroll={false}>
      <FavoritesMarketplace />
    </Screen>
  );
}
