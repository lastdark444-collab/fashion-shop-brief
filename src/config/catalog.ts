import type { ProductSort } from "@/shared/schemas/catalog";

export const CATALOG_TITLE = "Каталог";

export const sortOptions: Array<{ value: ProductSort; label: string }> = [
  { value: "new", label: "Сначала новые" },
  { value: "price_asc", label: "Сначала дешевле" },
  { value: "price_desc", label: "Сначала дороже" },
];

/** Подписи коллекций, на которые ведут секции главной. */
export const collectionTitles: Record<string, string> = {
  new: "Новая коллекция",
  home: "Домашняя одежда",
};

/** Шаг ползунка цены, ₽. */
export const PRICE_STEP = 100;

/** Сколько похожих товаров показывать на странице товара. */
export const RELATED_PRODUCTS_COUNT = 4;

/** Порог «Осталось N шт.» на странице товара. */
export const LOW_STOCK_THRESHOLD = 3;
