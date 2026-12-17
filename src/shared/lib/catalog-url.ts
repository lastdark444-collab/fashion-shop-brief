import type { ProductQuery, ProductSort } from "@/shared/schemas/catalog";

/** Состояние фильтров каталога, которое живёт в URL. Цены в рублях. */
export interface CatalogState {
  category?: string;
  collection?: string;
  size: string[];
  color: string[];
  minPrice?: number;
  maxPrice?: number;
  sort: ProductSort;
  page: number;
}

export const DEFAULT_SORT: ProductSort = "new";

export function toCatalogState(query: ProductQuery): CatalogState {
  return {
    category: query.category,
    collection: query.collection,
    size: query.size ?? [],
    color: query.color ?? [],
    minPrice: query.minPrice,
    maxPrice: query.maxPrice,
    sort: query.sort,
    page: query.page,
  };
}

/** Ссылка на каталог; значения по умолчанию в URL не попадают. Списки — через запятую. */
export function catalogUrl(state: Partial<CatalogState> = {}): string {
  const params = new URLSearchParams();
  if (state.category) params.set("category", state.category);
  if (state.collection) params.set("collection", state.collection);
  if (state.size?.length) params.set("size", state.size.join(","));
  if (state.color?.length) params.set("color", state.color.join(","));
  if (state.minPrice !== undefined) params.set("minPrice", String(state.minPrice));
  if (state.maxPrice !== undefined) params.set("maxPrice", String(state.maxPrice));
  if (state.sort && state.sort !== DEFAULT_SORT) params.set("sort", state.sort);
  if (state.page && state.page > 1) params.set("page", String(state.page));
  const query = params.toString();
  return query ? `/catalog?${query}` : "/catalog";
}

/** Смена категории: размеры, цвета и цены у категорий разные, поэтому они сбрасываются. */
export function categoryPatch(category: string | undefined): Partial<CatalogState> {
  return { category, size: [], color: [], minPrice: undefined, maxPrice: undefined };
}

/** Добавляет значение в список или убирает, если оно уже там. */
export function toggleValue(list: readonly string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** Сколько фильтров включено (для бейджа на кнопке «Фильтры»). Сортировка не считается. */
export function countActiveFilters(state: CatalogState): number {
  return (
    (state.category ? 1 : 0) +
    (state.collection ? 1 : 0) +
    state.size.length +
    state.color.length +
    (state.minPrice !== undefined || state.maxPrice !== undefined ? 1 : 0)
  );
}
