import type { ProductStatus } from "@/shared/dto";
import type { Db } from "@/server/db/connection";
import type {
  AdminProductFilter,
  AdminProductRepository,
  ProductFields,
} from "@/server/repositories/interfaces";
import type { AdminProductListRow, ProductRow } from "@/server/repositories/rows";

interface ListParams {
  q: string | null;
  category: number | null;
  status: string | null;
}

const LIST_WHERE = `
  FROM products p
  JOIN categories c ON c.id = p.category_id
  WHERE (@q IS NULL OR instr(seam_lower(p.name), seam_lower(@q)) > 0)
    AND (@category IS NULL OR p.category_id = @category)
    AND (@status IS NULL OR p.status = @status)
`;

export class SqliteAdminProductRepository implements AdminProductRepository {
  private readonly page;
  private readonly count;
  private readonly byId;
  private readonly bySlug;
  private readonly insert;
  private readonly updateStmt;
  private readonly statusStmt;
  private readonly touchStmt;
  private readonly deleteStmt;
  private readonly ordered;
  private readonly statusCounts;

  constructor(db: Db) {
    this.page = db.prepare<
      [ListParams & { sort: string; limit: number; offset: number }],
      AdminProductListRow
    >(`
      SELECT p.*, c.name AS category_name,
        COALESCE((SELECT SUM(v.stock) FROM product_variants v
                  WHERE v.product_id = p.id AND v.is_active = 1), 0) AS total_stock,
        (SELECT i.file_name FROM product_images i JOIN product_colors pc ON pc.id = i.color_id
         WHERE i.product_id = p.id ORDER BY pc.sort_order, pc.id, i.sort_order, i.id LIMIT 1) AS thumb_file
      ${LIST_WHERE}
      ORDER BY
        CASE WHEN @sort = 'name' THEN seam_lower(p.name) END ASC,
        CASE WHEN @sort = 'price_asc' THEN p.price_kop END ASC,
        CASE WHEN @sort = 'price_desc' THEN p.price_kop END DESC,
        p.updated_at DESC, p.id DESC
      LIMIT @limit OFFSET @offset
    `);
    this.count = db.prepare<[ListParams], { total: number }>(
      `SELECT COUNT(*) AS total ${LIST_WHERE}`,
    );
    this.byId = db.prepare<[number], ProductRow>("SELECT * FROM products WHERE id = ?");
    this.bySlug = db.prepare<[string], ProductRow>("SELECT * FROM products WHERE slug = ?");
    this.insert = db.prepare<
      [string, string, string, number, number, number, string, string],
      ProductRow
    >(`
      INSERT INTO products (slug, name, description, price_kop, category_id, is_new, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?) RETURNING *
    `);
    this.updateStmt = db.prepare<
      {
        id: number;
        slug: string | null;
        name: string | null;
        description: string | null;
        priceKop: number | null;
        categoryId: number | null;
        isNew: number | null;
        now: string;
      },
      ProductRow
    >(`
      UPDATE products SET
        slug = COALESCE(@slug, slug),
        name = COALESCE(@name, name),
        description = COALESCE(@description, description),
        price_kop = COALESCE(@priceKop, price_kop),
        category_id = COALESCE(@categoryId, category_id),
        is_new = COALESCE(@isNew, is_new),
        updated_at = @now
      WHERE id = @id RETURNING *
    `);
    this.statusStmt = db.prepare<[string, string, number]>(
      "UPDATE products SET status = ?, updated_at = ? WHERE id = ?",
    );
    this.touchStmt = db.prepare<[string, number]>(
      "UPDATE products SET updated_at = ? WHERE id = ?",
    );
    this.deleteStmt = db.prepare<[number]>("DELETE FROM products WHERE id = ?");
    this.ordered = db.prepare<[number], { found: number }>(`
      SELECT EXISTS (
        SELECT 1 FROM order_items oi JOIN product_variants v ON v.id = oi.variant_id
        WHERE v.product_id = ?
      ) AS found
    `);
    this.statusCounts = db.prepare<[], { status: ProductStatus; n: number }>(
      "SELECT status, COUNT(*) AS n FROM products GROUP BY status",
    );
  }

  list(filter: AdminProductFilter): { rows: AdminProductListRow[]; total: number } {
    const params: ListParams = {
      q: filter.q ?? null,
      category: filter.categoryId ?? null,
      status: filter.status ?? null,
    };
    return {
      rows: this.page.all({
        ...params,
        sort: filter.sort,
        limit: filter.limit,
        offset: filter.offset,
      }),
      total: this.count.get(params)?.total ?? 0,
    };
  }

  findById(id: number): ProductRow | undefined {
    return this.byId.get(id);
  }

  findBySlug(slug: string): ProductRow | undefined {
    return this.bySlug.get(slug);
  }

  create(fields: ProductFields, nowDb: string): ProductRow {
    const row = this.insert.get(
      fields.slug,
      fields.name,
      fields.description,
      fields.priceKop,
      fields.categoryId,
      fields.isNew ? 1 : 0,
      nowDb,
      nowDb,
    );
    if (!row) throw new Error("INSERT INTO products не вернул строку");
    return row;
  }

  update(id: number, fields: Partial<ProductFields>, nowDb: string): ProductRow {
    const row = this.updateStmt.get({
      id,
      slug: fields.slug ?? null,
      name: fields.name ?? null,
      description: fields.description ?? null,
      priceKop: fields.priceKop ?? null,
      categoryId: fields.categoryId ?? null,
      isNew: fields.isNew === undefined ? null : Number(fields.isNew),
      now: nowDb,
    });
    if (!row) throw new Error(`Товар ${id} не найден`);
    return row;
  }

  setStatus(id: number, status: ProductStatus, nowDb: string): void {
    this.statusStmt.run(status, nowDb, id);
  }

  touch(id: number, nowDb: string): void {
    this.touchStmt.run(nowDb, id);
  }

  delete(id: number): void {
    this.deleteStmt.run(id);
  }

  hasOrders(id: number): boolean {
    return this.ordered.get(id)?.found === 1;
  }

  countByStatus(): Record<ProductStatus, number> {
    const counts: Record<ProductStatus, number> = { draft: 0, published: 0, archived: 0 };
    for (const row of this.statusCounts.all()) counts[row.status] = row.n;
    return counts;
  }
}
