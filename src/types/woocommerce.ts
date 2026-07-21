export type WooImage = {
  id: number;
  src: string;
  thumbnail: string;
  alt: string;
};

export type WooPrices = {
  price: string;
  regular_price: string;
  sale_price: string;
  price_range: { min_amount: string; max_amount: string } | null;
  currency_code: string;
  currency_symbol: string;
  currency_minor_unit: number;
  currency_decimal_separator: string;
  currency_thousand_separator: string;
  currency_prefix: string;
  currency_suffix: string;
};

export type WooProductAttribute = {
  id: number;
  name: string;
  taxonomy: string | null;
  has_variations: boolean;
  terms: { id: number; name: string; slug: string }[];
};

export type WooProduct = {
  id: number;
  name: string;
  slug: string;
  type: string;
  short_description: string;
  description: string;
  prices: WooPrices;
  average_rating: string;
  review_count: number;
  images: WooImage[];
  categories: { id: number; name: string; slug: string }[];
  attributes: WooProductAttribute[];
  variations: number[];
  has_options: boolean;
  is_purchasable: boolean;
  is_in_stock: boolean;
  parent?: number;
  variation?: string;
  extensions: Record<string, unknown>;
};

export type WooCategory = {
  id: number;
  name: string;
  slug: string;
  description: string;
  parent: number;
  count: number;
  image: WooImage | null;
  review_count: number;
  permalink: string;
};

export function isWooProduct(value: unknown): value is WooProduct {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<WooProduct>;
  return (
    typeof item.id === 'number' &&
    typeof item.name === 'string' &&
    typeof item.slug === 'string' &&
    !!item.prices &&
    Array.isArray(item.images) &&
    Array.isArray(item.categories) &&
    Array.isArray(item.attributes)
  );
}

export function isWooCategory(value: unknown): value is WooCategory {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<WooCategory>;
  return typeof item.id === 'number' && typeof item.name === 'string' && typeof item.slug === 'string';
}
