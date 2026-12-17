import type {
  CatalogFiltersDto,
  CategoryDto,
  ProductCardDto,
  ProductDetailDto,
  ProductListDto,
} from "@/shared/dto";
import type { ProductQuery } from "@/shared/schemas/catalog";
import { rublesToKop } from "@/shared/lib/format";
import { compareSizes } from "@/shared/lib/sizes";
import { NotFoundError } from "@/server/errors";
import {
  groupByProductId,
  toCategoryDto,
  toProductCardDto,
  toProductDetailDto,
} from "@/server/mappers/product-mapper";
import type { CategoryRepository, ProductRepository } from "@/server/repositories/interfaces";
import type { ProductRow } from "@/server/repositories/rows";

/** Коллекция «new» в URL каталога — товары с отметкой «Новая коллекция». */
export const NEW_COLLECTION = "new";

/** Витрина: только опубликованные товары. Черновик видит лишь администратор в предпросмотре. */
export class CatalogService {
  constructor(
    private readonly products: ProductRepository,
    private readonly categories: CategoryRepository,
  ) {}

  listCategories(): CategoryDto[] {
    return this.categories.findAll().map(toCategoryDto);
  }

  /** Категории, где есть что купить: колонка «Коллекции» в подвале. */
  listCategoriesWithProducts(): CategoryDto[] {
    return this.categories.findWithPublishedProducts().map(toCategoryDto);
  }

  /** Есть ли на витрине хоть один товар (иначе каталог показывает «Пока здесь пусто»). */
  hasProducts(): boolean {
    return this.products.findMany({ sort: "new", limit: 1, offset: 0 }).total > 0;
  }

  listProducts(query: ProductQuery): ProductListDto {
    if (query.category && !this.categories.findBySlug(query.category)) {
      throw new NotFoundError("Категория не найдена");
    }

    const { rows, total } = this.products.findMany({
      categorySlug: query.category,
      isNew: query.collection === NEW_COLLECTION ? true : undefined,
      sizes: query.size,
      colors: query.color,
      minPriceKop: query.minPrice === undefined ? undefined : rublesToKop(query.minPrice),
      maxPriceKop: query.maxPrice === undefined ? undefined : rublesToKop(query.maxPrice),
      sort: query.sort,
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
    });

    return {
      items: this.toCards(rows),
      total,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  /** «Новая коллекция» на главной: опубликованные с is_new, новые первыми. */
  getNewCollection(limit: number): ProductCardDto[] {
    const { rows } = this.products.findMany({ isNew: true, sort: "new", limit, offset: 0 });
    return this.toCards(rows);
  }

  /** Секция главной по категории («Домашняя одежда»), новые первыми. */
  getCategoryProducts(categorySlug: string, limit: number): ProductCardDto[] {
    const { rows } = this.products.findMany({ categorySlug, sort: "new", limit, offset: 0 });
    return this.toCards(rows);
  }

  /** Карточка рядом с плиткой категории: последний опубликованный товар; нет — ячейка пустая. */
  getLatestInCategory(categorySlug: string): ProductCardDto | undefined {
    const row = this.products.findLatestInCategory(categorySlug);
    return row ? this.toCards([row])[0] : undefined;
  }

  /** Карточки опубликованных товаров в порядке переданных id (избранное). */
  getCardsByIds(ids: number[]): ProductCardDto[] {
    return this.toCards(orderBy(ids, this.products.findPublishedByIds(ids), (row) => row.id));
  }

  /**
   * Страница товара. Черновик и архив — 404 для всех, кроме предпросмотра администратором
   * (`includeUnpublished` выставляет страница только после проверки роли).
   */
  getProduct(slug: string, options: { includeUnpublished?: boolean } = {}): ProductDetailDto {
    const product = this.products.findBySlug(slug);
    if (!product || (product.status !== "published" && !options.includeUnpublished)) {
      throw new NotFoundError("Товар не найден");
    }
    const category = this.categories.findById(product.category_id);
    if (!category) throw new NotFoundError("Категория товара не найдена");

    return toProductDetailDto(
      product,
      category,
      this.products.findColorsByProductIds([product.id]),
      this.products.findImagesByProductIds([product.id]),
      this.products.findActiveVariantsByProductId(product.id),
    );
  }

  /** Товары той же категории для блока «Вам может понравиться», без самого товара. */
  getRelated(product: ProductDetailDto, limit: number): ProductCardDto[] {
    const { rows } = this.products.findMany({
      categorySlug: product.category.slug,
      sort: "new",
      limit: limit + 1,
      offset: 0,
    });
    return this.toCards(rows.filter((row) => row.id !== product.id).slice(0, limit));
  }

  /** Варианты фильтров из реальных данных; с категорией — только её размеры, цвета и цены. */
  getFilters(categorySlug?: string): CatalogFiltersDto {
    const options = this.products.getFilterOptions(categorySlug);
    return {
      categories: this.listCategories(),
      sizes: [...options.sizes].sort(compareSizes),
      colors: options.colors,
      price: {
        min: Math.floor(options.minPriceKop / 100),
        max: Math.ceil(options.maxPriceKop / 100),
      },
    };
  }

  private toCards(rows: ProductRow[]): ProductCardDto[] {
    const ids = rows.map((row) => row.id);
    const colors = groupByProductId(this.products.findColorsByProductIds(ids));
    const images = groupByProductId(this.products.findImagesByProductIds(ids));
    return rows.map((row) =>
      toProductCardDto(row, colors.get(row.id) ?? [], images.get(row.id) ?? []),
    );
  }
}

/** Строки в порядке ключей `keys`; ключи без строки пропускаются. */
function orderBy<K, T>(keys: K[], rows: T[], keyOf: (row: T) => K): T[] {
  const byKey = new Map(rows.map((row) => [keyOf(row), row]));
  return keys.map((key) => byKey.get(key)).filter((row): row is T => row !== undefined);
}
