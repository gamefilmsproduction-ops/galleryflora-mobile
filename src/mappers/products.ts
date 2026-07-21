import type { AppMoney, AppProduct, AppVariation, AppVariationAttribute } from '@/src/types/models';
import type { WooPrices, WooProduct, WooProductAttribute } from '@/src/types/woocommerce';
import { plainText } from '@/src/utils/text';

function toMajorUnits(value: string, minorUnit: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed / 10 ** minorUnit : 0;
}

export function mapMoney(prices: WooPrices): AppMoney {
  const sale = toMajorUnits(prices.sale_price, prices.currency_minor_unit);
  const regular = toMajorUnits(prices.regular_price, prices.currency_minor_unit);
  return {
    amount: toMajorUnits(prices.price, prices.currency_minor_unit),
    regularAmount: regular,
    saleAmount: sale > 0 && sale < regular ? sale : null,
    currencyCode: prices.currency_code,
    currencySymbol: plainText(prices.currency_symbol),
    minorUnit: prices.currency_minor_unit,
    range: prices.price_range
      ? {
          min: toMajorUnits(prices.price_range.min_amount, prices.currency_minor_unit),
          max: toMajorUnits(prices.price_range.max_amount, prices.currency_minor_unit),
        }
      : null,
  };
}

function normalizeAttributeKey(value: string): string {
  return plainText(value.split('/')[0]).trim().toLowerCase().replace(/^pa[_-]/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function mapVariationAttributes(attributes: WooProductAttribute[]): AppVariationAttribute[] {
  return attributes
    .filter((attribute) => attribute.has_variations)
    .map((attribute) => ({
      key: normalizeAttributeKey(attribute.taxonomy || attribute.name),
      name: plainText(attribute.name.split('/')[0]).trim(),
      options: attribute.terms.map((term) => plainText(term.name)).filter(Boolean),
    }))
    .filter((attribute) => attribute.key && attribute.options.length);
}

function parseVariationLabel(value: string | undefined): Record<string, string> {
  if (!value) return {};
  return value.split(',').reduce<Record<string, string>>((result, part) => {
    const separatorIndex = part.indexOf(':');
    if (separatorIndex < 0) return result;
    const key = normalizeAttributeKey(part.slice(0, separatorIndex));
    const option = plainText(part.slice(separatorIndex + 1)).trim();
    if (key && option) result[key] = option;
    return result;
  }, {});
}

function findAttribute(attributes: WooProductAttribute[], taxonomy: string): string | null {
  const attribute = attributes.find((item) => item.taxonomy === taxonomy);
  return attribute?.terms.map((term) => plainText(term.name)).filter(Boolean).join(', ') || null;
}

export function mapWooProduct(product: WooProduct): AppProduct {
  const descriptionHtml = product.description.replace(/<div[^>]*class=["'][^"']*tinv-wraper[\s\S]*$/i, '');
  return {
    id: product.id,
    name: plainText(product.name),
    slug: product.slug,
    description: plainText(descriptionHtml),
    shortDescription: plainText(product.short_description),
    type: product.type,
    images: product.images.map((image) => ({
      id: image.id,
      url: image.src,
      thumbnailUrl: image.thumbnail || image.src,
      alt: plainText(image.alt || product.name),
    })),
    categoryIds: product.categories.map((category) => category.id),
    categoryNames: product.categories.map((category) => plainText(category.name)),
    price: mapMoney(product.prices),
    rating: Number(product.average_rating) || 0,
    reviewCount: product.review_count,
    isInStock: product.is_in_stock,
    isPurchasable: product.is_purchasable,
    isVariable: product.type === 'variable' || product.has_options,
    variationIds: product.variations,
    variationAttributes: mapVariationAttributes(product.attributes),
    country: findAttribute(product.attributes, 'pa_country'),
    stemLength: findAttribute(product.attributes, 'pa_stem-length'),
    pack: findAttribute(product.attributes, 'pa_pack'),
    minimumOrder: findAttribute(product.attributes, 'pa_min-order'),
  };
}

export function mapWooVariation(product: WooProduct): AppVariation {
  const selectedFromAttributes = product.attributes.reduce<Record<string, string>>((result, attribute) => {
    const option = attribute.terms[0]?.name;
    const key = normalizeAttributeKey(attribute.taxonomy || attribute.name);
    if (key && option) result[key] = plainText(option);
    return result;
  }, {});
  const selectedAttributes = Object.keys(selectedFromAttributes).length
    ? selectedFromAttributes
    : parseVariationLabel(product.variation);
  const image = product.images[0];
  return {
    id: product.id,
    parentId: product.parent ?? 0,
    name: plainText(product.name),
    image: image ? {
      id: image.id,
      url: image.src,
      thumbnailUrl: image.thumbnail || image.src,
      alt: plainText(image.alt || product.name),
    } : null,
    price: mapMoney(product.prices),
    isInStock: product.is_in_stock,
    isPurchasable: product.is_purchasable,
    selectedAttributes,
  };
}
