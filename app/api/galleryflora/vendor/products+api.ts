import { proxyVendorData } from '@/src/server/vendorDataProxy';

export function GET(request: Request) {
  return proxyVendorData(request, 'products');
}

export function POST(request: Request) {
  return proxyVendorData(request, 'products');
}

export function PUT(request: Request) {
  return proxyVendorData(request, 'products');
}

export function PATCH(request: Request) {
  return proxyVendorData(request, 'products');
}

export function DELETE(request: Request) {
  return proxyVendorData(request, 'products');
}
