import { proxyVendorAvailability } from '@/src/server/vendorDataProxy';

export function POST(request: Request) {
  return proxyVendorAvailability(request);
}
