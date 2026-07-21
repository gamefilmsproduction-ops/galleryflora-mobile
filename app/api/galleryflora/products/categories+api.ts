import { proxyGalleryFlora } from '@/src/server/galleryFloraProxy';

export function GET(request: Request) {
  return proxyGalleryFlora(request, '/products/categories');
}
