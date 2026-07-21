import { Stack, useLocalSearchParams } from 'expo-router';

import { ProductDetails } from '@/src/components/ProductDetails';
import { Screen } from '@/src/components/Screen';

function parseProductId(value: string | string[] | undefined): number | null {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return null;
  const parsed = Number(rawValue);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();

  return (
    <Screen scroll={false}>
      <Stack.Screen options={{ headerShown: false }} />
      <ProductDetails productId={parseProductId(id)} />
    </Screen>
  );
}
