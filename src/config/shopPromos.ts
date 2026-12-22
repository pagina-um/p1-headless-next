export const SHOP_URL = "https://paginaum.myshopify.com/collections/all";

export const SHOP_BOOKS = {
  brasCubas: {
    title: "Correio Mercantil de Brás Cubas",
    author: "Pedro Almeida Vieira",
    cover: "/loja/correio-mercantil-bras-cubas.webp",
    href: "https://paginaum.myshopify.com/products/correio-mercantil-de-bras-cubas-de-pedro-almeida-vieira",
    palette: "sepia",
  },
  primado: {
    title: "Primado do Direito",
    author: "Miguel dos Santos Pereira",
    cover: "/loja/primado-do-direito.webp",
    href: "https://paginaum.myshopify.com/products/primado-do-direito-de-miguel-dos-santos-pereira?variant=57349000921432",
    palette: "blue",
  },
  valores: {
    title: "Valores em vez de Ideologias",
    author: "Pedro Almeida Vieira",
    cover: "/loja/valores-em-vez-de-ideologias.webp",
    href: "https://paginaum.myshopify.com/products/valores-em-vez-de-ideologias",
    palette: "red",
  },
} as const;

export const SHOP_PROMOS = {
  shopBrasCubasHorizontal: { product: "brasCubas", orientation: "horizontal" },
  shopBrasCubasVertical: { product: "brasCubas", orientation: "vertical" },
  shopPrimadoHorizontal: { product: "primado", orientation: "horizontal" },
  shopPrimadoVertical: { product: "primado", orientation: "vertical" },
  shopValoresHorizontal: { product: "valores", orientation: "horizontal" },
  shopValoresVertical: { product: "valores", orientation: "vertical" },
  shopStoreHorizontal: { product: "store", orientation: "horizontal" },
  shopStoreVertical: { product: "store", orientation: "vertical" },
} as const;

export type ShopPromoType = keyof typeof SHOP_PROMOS;
export const SHOP_PROMO_TYPES = Object.keys(SHOP_PROMOS) as ShopPromoType[];

export function isShopPromoType(type: string): type is ShopPromoType {
  return Object.prototype.hasOwnProperty.call(SHOP_PROMOS, type);
}

export function shopPromoDefinition(type: ShopPromoType) {
  const { product, orientation } = SHOP_PROMOS[type];
  const title = product === "store" ? "Loja PÁGINA UM" : SHOP_BOOKS[product].title;
  return {
    type,
    title: `${title} · ${orientation === "horizontal" ? "Horizontal" : "Vertical"}`,
    content: product === "store" ? "Ligação ao catálogo da loja." : "Capa e ligação directa ao livro na loja.",
    defaultSize: orientation === "horizontal"
      ? { width: 5, height: 3 }
      : { width: 3, height: 6 },
    minSize: orientation === "horizontal"
      ? { width: 3, height: 2 }
      : { width: 2, height: 4 },
  };
}

export function isLegacyBookPromo(type: string): boolean {
  return type === "bookPresale" || type === "bookPresalePrimado" || type === "bookPresaleValores";
}
