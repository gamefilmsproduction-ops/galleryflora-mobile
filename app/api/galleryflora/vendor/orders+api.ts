import { proxyVendorData } from '@/src/server/vendorDataProxy';

export function GET(request: Request) {
  return proxyVendorData(request, 'orders');
}

export function POST(request: Request) {
  return proxyVendorData(request, 'orders');
}

export function PUT(request: Request) {
  return proxyVendorData(request, 'orders');
}

export function PATCH(request: Request) {
  return proxyVendorData(request, 'orders');
}

export function DELETE(request: Request) {
  return proxyVendorData(request, 'orders');
}
