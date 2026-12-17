import type { Db } from "@/server/db/connection";
import type {
  ProductFilter,
  ProductFilterOptionsRow,
  ProductRepository,
} from "@/server/repositories/interfaces";
import type {
  ProductColorRow,
  ProductImageRow,
  ProductRow,
  ProductVariantRow,
} from "@/server/repositories/rows";

interface FilterParams {
  category: string | null;
  isNew: number | null;
  sizes: string | null;
  colors: string | null;
  minPrice: number | null;
  maxPrice: number | null;
}

/**
 * Витрина видит только опубликованные товары. Один статический WHERE на все фильтры:
 * пустой фильтр передаётся как NULL, списки — JSON-массивом через json_each.
 * Значения пользователя в текст SQL не попадают.
 */
const FILTER_WHERE = `
  FROM products p
  JOIN categories c ON c.id = p.category_id
  WHERE p.status = 'published'
    AND (@category IS NULL OR c.slug = @category)
    AND (@isNew IS NULL OR p.is_new = @isNew)
    AND (@minPrice IS NULL OR p.price_kop >= @minPrice)
    AND (@maxPrice IS NULL OR p.price_kop <= @maxPrice)
    AND (@sizes IS NULL OR EXISTS (
      SELECT 1 FROM product_variants v
      WHERE v.product_id = p.id AND v.is_active = 1 AND v.stock > 0
        AND v.size IN (SELECT value FROM json_each(@sizes))))
    AND (@colors IS NULL OR EXISTS (
      SELECT 1 FROM product_colors pc
      WHERE pc.product_id = p.id
        AND pc.name IN (SELECT value FROM json_each(@colors))))
`;

/** Статический фрагмент: строки дочерней таблицы только из опубликованных товаров категории @category. */
const publishedScope = (productIdColumn: "v.product_id" | "pc.product_id") => `
  JOIN products p ON p.id = ${productIdColumn}
  JOIN categories c ON c.id = p.category_id
  WHERE p.status = 'published' AND (@category IS NULL OR c.slug = @category)
`;

const ids = (values: number[]) => JSON.stringify(values);
const list = (values: string[] | undefined) =>
  values && values.length > 0 ? JSON.stringify(values) : null;

export class SqliteProductRepository implements ProductRepository {
  private readonly page;
  private readonly count;
  private readonly bySlug;
  private readonly publishedByIds;
  private readonly latestInCategory;
  private readonly colors;
  private readonly images;
  private readonly variants;
  private readonly sizes;
  private readonly colorOptions;
  private readonly priceRange;

  constructor(db: Db) {
    this.page = db.prepare<
      [FilterParams & { sort: string; limit: number; offset: number }],
      ProductRow
    >(`
      SELECT p.* ${FILTER_WHERE}
      ORDER BY
        CASE WHEN @sort = 'price_asc' THEN p.price_kop END ASC,
        CASE WHEN @sort = 'price_desc' THEN p.price_kop END DESC,
        p.created_at DESC,
        p.id DESC
      LIMIT @limit OFFSET @offset
    `);
    this.count = db.prepare<[FilterParams], { total: number }>(
      `SELECT COUNT(*) AS total ${FILTER_WHERE}`,
    );
    this.bySlug = db.prepare<[string], ProductRow>("SELECT * FROM products WHERE slug = ?");
    this.publishedByIds = db.prepare<[string], ProductRow>(
      `SELECT * FROM products
       WHERE status = 'published' AND id IN (SELECT value FROM json_each(?))`,
    );
    this.latestInCategory = db.prepare<[string], ProductRow>(`
      SELECT p.* FROM products p JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'published' AND c.slug = ?
      ORDER BY p.created_at DESC, p.id DESC LIMIT 1
    `);
    this.colors = db.prepare<[string], ProductColorRow>(
      `SELECT * FROM product_colors
       WHERE product_id IN (SELECT value FROM json_each(?))
       ORDER BY product_id, sort_order, id`,
    );
    // Порядок фото: цвета по порядку, внутри цвета — sort_order (0 — на карточке, 1 — при наведении)
    this.images = db.prepare<[string], ProductImageRow>(
      `SELECT i.* FROM product_images i
       JOIN product_colors pc ON pc.id = i.color_id
       WHERE i.product_id IN (SELECT value FROM json_each(?))
       ORDER BY i.product_id, pc.sort_order, pc.id, i.sort_order, i.id`,
    );
    this.variants = db.prepare<[number], ProductVariantRow>(
      `SELECT v.* FROM product_variants v
       JOIN product_colors pc ON pc.id = v.color_id
       WHERE v.product_id = ? AND v.is_active = 1
       ORDER BY pc.sort_order, pc.id, v.id`,
    );
    // @category = NULL — по всему каталогу
    this.sizes = db.prepare<[{ category: string | null }], { size: string }>(`
      SELECT DISTINCT v.size
      FROM product_variants v ${publishedScope("v.product_id")} AND v.is_active = 1
    `);
    this.colorOptions = db.prepare<[{ category: string | null }], { name: string; hex: string }>(`
      SELECT pc.name, MIN(pc.hex) AS hex
      FROM product_colors pc ${publishedScope("pc.product_id")}
      GROUP BY pc.name ORDER BY pc.name
    `);
    this.priceRange = db.prepare<
      [{ category: string | null }],
      { min: number | null; max: number | null }
    >(`
      SELECT MIN(p.price_kop) AS min, MAX(p.price_kop) AS max
      FROM products p
      JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'published' AND (@category IS NULL OR c.slug = @category)
    `);
  }

  findMany(filter: ProductFilter): { rows: ProductRow[]; total: number } {
    const params: FilterParams = {
      category: filter.categorySlug ?? null,
      isNew: filter.isNew === undefined ? null : Number(filter.isNew),
      sizes: list(filter.sizes),
      colors: list(filter.colors),
      minPrice: filter.minPriceKop ?? null,
      maxPrice: filter.maxPriceKop ?? null,
    };
    const rows = this.page.all({
      ...params,
      sort: filter.sort,
      limit: filter.limit,
      offset: filter.offset,
    });
    const total = this.count.get(params)?.total ?? 0;
    return { rows, total };
  }

  findBySlug(slug: string): ProductRow | undefined {
    return this.bySlug.get(slug);
  }

  findPublishedByIds(productIds: number[]): ProductRow[] {
    return productIds.length === 0 ? [] : this.publishedByIds.all(ids(productIds));
  }

  findLatestInCategory(categorySlug: string): ProductRow | undefined {
    return this.latestInCategory.get(categorySlug);
  }

  findColorsByProductIds(productIds: number[]): ProductColorRow[] {
    return productIds.length === 0 ? [] : this.colors.all(ids(productIds));
  }

  findImagesByProductIds(productIds: number[]): ProductImageRow[] {
    return productIds.length === 0 ? [] : this.images.all(ids(productIds));
  }

  findActiveVariantsByProductId(id: number): ProductVariantRow[] {
    return this.variants.all(id);
  }

  getFilterOptions(categorySlug?: string): ProductFilterOptionsRow {
    const scope = { category: categorySlug ?? null };
    const range = this.priceRange.get(scope);
    return {
      sizes: this.sizes.all(scope).map((row) => row.size),
      colors: this.colorOptions.all(scope),
      minPriceKop: range?.min ?? 0,
      maxPriceKop: range?.max ?? 0,
    };
  }
}
