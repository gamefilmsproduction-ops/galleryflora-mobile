import { proxyVendorOrderTransition } from '@/src/server/vendorDataProxy';

export function POST(request: Request) {
  return proxyVendorOrderTransition(request);
}
