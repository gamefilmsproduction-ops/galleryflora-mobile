import { useEffect, useState } from 'react';

import {
  getProductSupplierSnapshot,
  requestProductSupplier,
  subscribeProductSuppliers,
  type ProductSupplierSnapshot,
} from '@/src/api/suppliers';

export function useProductSupplier(productId: number): ProductSupplierSnapshot {
  const [snapshot, setSnapshot] = useState(() => getProductSupplierSnapshot(productId));

  useEffect(() => {
    const updateSnapshot = () => setSnapshot(getProductSupplierSnapshot(productId));
    updateSnapshot();
    const unsubscribe = subscribeProductSuppliers(updateSnapshot);
    requestProductSupplier(productId);
    return unsubscribe;
  }, [productId]);

  return snapshot;
}
