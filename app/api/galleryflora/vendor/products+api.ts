import { proxyVendorAvailability, proxyVendorData } from '@/src/server/vendorDataProxy';

export function GET(request: Request) {
  return proxyVendorData(request, 'products');
}

export function POST(request: Request) {
  return proxyVendorAvailability(request);
}
