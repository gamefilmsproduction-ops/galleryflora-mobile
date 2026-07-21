export type AppImage = {
  id: number;
  url: string;
  thumbnailUrl: string;
  alt: string;
};

export type AppMoney = {
  amount: number;
  regularAmount: number;
  saleAmount: number | null;
  currencyCode: string;
  currencySymbol: string;
  minorUnit: number;
  range: { min: number; max: number } | null;
};

export type AppVariationAttribute = {
  key: string;
  name: string;
  options: string[];
};

export type AppVariation = {
  id: number;
  parentId: number;
  name: string;
  image: AppImage | null;
  price: AppMoney;
  isInStock: boolean;
  isPurchasable: boolean;
  selectedAttributes: Record<string, string>;
};

export type AppProduct = {
  id: number;
  name: string;
  slug: string;
  description: string;
  shortDescription: string;
  type: 'simple' | 'variable' | 'variation' | 'grouped' | 'external' | string;
  images: AppImage[];
  categoryIds: number[];
  categoryNames: string[];
  price: AppMoney;
  rating: number;
  reviewCount: number;
  isInStock: boolean;
  isPurchasable: boolean;
  isVariable: boolean;
  variationIds: number[];
  variationAttributes: AppVariationAttribute[];
  country: string | null;
  stemLength: string | null;
  pack: string | null;
  minimumOrder: string | null;
};

export type AppCategory = {
  id: number;
  name: string;
  slug: string;
  description: string;
  parentId: number | null;
  productCount: number;
  image: AppImage | null;
};

export type AppSupplier = {
  id: string;
  name: string;
  country: string | null;
  rating: number | null;
  imageUrl: string | null;
};

export type FavoriteItem = Pick<AppProduct, 'id' | 'name' | 'images' | 'price'>;

export type CartItem = {
  key: string;
  productId: number;
  productName: string;
  image: AppImage | null;
  unitPrice: AppMoney;
  quantity: number;
  variationId: number | null;
  selectedAttributes: Record<string, string>;
  selectedStemLength: string | null;
  isInStock: boolean;
  isPurchasable: boolean;
};
