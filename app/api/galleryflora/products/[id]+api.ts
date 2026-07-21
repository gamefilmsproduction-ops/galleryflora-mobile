import { proxyGalleryFlora } from '@/src/server/galleryFloraProxy';

export function GET(request: Request, { id }: Record<string, string>) {
  if (!/^\d+$/.test(id)) return Response.json({ message: 'Invalid product id.' }, { status: 400 });
  return proxyGalleryFlora(request, `/products/${id}`);
}
