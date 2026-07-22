import type { AppCategory, AppProduct } from '@/src/types/models';

export function collectCategorySubtreeIds(categories: AppCategory[], selectedCategoryId: number): number[] {
  if (!categories.some((category) => category.id === selectedCategoryId)) return [];

  const childrenByParent = new Map<number, number[]>();
  categories.forEach((category) => {
    if (category.parentId === null) return;
    const children = childrenByParent.get(category.parentId) ?? [];
    children.push(category.id);
    childrenByParent.set(category.parentId, children);
  });

  const ids: number[] = [];
  const visited = new Set<number>();
  const queue = [selectedCategoryId];
  while (queue.length) {
    const categoryId = queue.shift();
    if (categoryId === undefined || visited.has(categoryId)) continue;
    visited.add(categoryId);
    ids.push(categoryId);
    queue.push(...(childrenByParent.get(categoryId) ?? []));
  }
  return ids;
}

export function deduplicateProductsById(products: AppProduct[]): AppProduct[] {
  const seen = new Set<number>();
  return products.filter((product) => {
    if (seen.has(product.id)) return false;
    seen.add(product.id);
    return true;
  });
}
