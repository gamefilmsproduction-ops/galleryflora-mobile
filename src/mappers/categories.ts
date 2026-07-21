import type { AppCategory } from '@/src/types/models';
import type { WooCategory } from '@/src/types/woocommerce';
import { plainText } from '@/src/utils/text';

export function mapWooCategory(category: WooCategory): AppCategory {
  return {
    id: category.id,
    name: plainText(category.name),
    slug: category.slug,
    description: plainText(category.description),
    parentId: category.parent || null,
    productCount: category.count,
    image: category.image
      ? {
          id: category.image.id,
          url: category.image.src,
          thumbnailUrl: category.image.thumbnail || category.image.src,
          alt: plainText(category.image.alt || category.name),
        }
      : null,
  };
}
