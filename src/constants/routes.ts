export const routes = {
  home: '/',
  catalog: '/catalog',
  suppliers: '/suppliers',
  favorites: '/favorites',
  profile: '/profile',
  cart: '/cart',
  search: '/search',
  product: (id: number | string) => `/product/${id}` as const,
} as const;
