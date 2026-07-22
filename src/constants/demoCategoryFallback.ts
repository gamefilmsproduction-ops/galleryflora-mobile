// Temporary demo fallback until WooCommerce category assignments are completed.
// Set `enabled` to false to restore the existing real subtree filtering for every category.
export const demoCategoryFallback = {
  enabled: true,
  categories: [
    { id: 137, name: 'All seasonal' },
    { id: 133, name: 'Evergreen flowers' },
    { id: 145, name: 'Greenery' },
    { id: 177, name: 'Packing' },
    { id: 160, name: 'Plants' },
  ],
} as const;

export function getDemoCategoryFallback(categoryId: number | null) {
  if (!demoCategoryFallback.enabled || categoryId === null) return null;
  return demoCategoryFallback.categories.find((category) => category.id === categoryId) ?? null;
}
