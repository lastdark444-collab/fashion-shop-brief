import type { Db } from "@/server/db/connection";
import type { CategoryFields, CategoryRepository } from "@/server/repositories/interfaces";
import type { CategoryRow, CategoryWithCountRow } from "@/server/repositories/rows";

export class SqliteCategoryRepository implements CategoryRepository {
  private readonly all;
  private readonly byId;
  private readonly bySlug;
  private readonly withPublished;
  private readonly withCounts;
  private readonly productCount;
  private readonly insert;
  private readonly updateStmt;
  private readonly deleteStmt;

  constructor(db: Db) {
    this.all = db.prepare<[], CategoryRow>("SELECT * FROM categories ORDER BY sort_order, id");
    this.byId = db.prepare<[number], CategoryRow>("SELECT * FROM categories WHERE id = ?");
    this.bySlug = db.prepare<[string], CategoryRow>("SELECT * FROM categories WHERE slug = ?");
    this.withPublished = db.prepare<[], CategoryRow>(`
      SELECT c.* FROM categories c
      WHERE EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id AND p.status = 'published')
      ORDER BY c.sort_order, c.id
    `);
    this.withCounts = db.prepare<[], CategoryWithCountRow>(`
      SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
      FROM categories c ORDER BY c.sort_order, c.id
    `);
    this.productCount = db.prepare<[number], { n: number }>(
      "SELECT COUNT(*) AS n FROM products WHERE category_id = ?",
    );
    this.insert = db.prepare<[string, string, string, number, number], CategoryRow>(`
      INSERT INTO categories (slug, name, size_set, sort_order, is_system) VALUES (?, ?, ?, ?, ?)
      RETURNING *
    `);
    this.updateStmt = db.prepare<
      {
        id: number;
        slug: string | null;
        name: string | null;
        sizeSet: string | null;
        sortOrder: number | null;
      },
      CategoryRow
    >(`
      UPDATE categories SET
        slug = COALESCE(@slug, slug),
        name = COALESCE(@name, name),
        size_set = COALESCE(@sizeSet, size_set),
        sort_order = COALESCE(@sortOrder, sort_order)
      WHERE id = @id RETURNING *
    `);
    this.deleteStmt = db.prepare<[number]>("DELETE FROM categories WHERE id = ?");
  }

  findAll(): CategoryRow[] {
    return this.all.all();
  }

  findById(id: number): CategoryRow | undefined {
    return this.byId.get(id);
  }

  findBySlug(slug: string): CategoryRow | undefined {
    return this.bySlug.get(slug);
  }

  findWithPublishedProducts(): CategoryRow[] {
    return this.withPublished.all();
  }

  listWithProductCounts(): CategoryWithCountRow[] {
    return this.withCounts.all();
  }

  countProducts(id: number): number {
    return this.productCount.get(id)?.n ?? 0;
  }

  create(fields: CategoryFields & { isSystem?: boolean }): CategoryRow {
    const row = this.insert.get(
      fields.slug,
      fields.name,
      fields.sizeSet,
      fields.sortOrder,
      fields.isSystem ? 1 : 0,
    );
    if (!row) throw new Error("INSERT INTO categories не вернул строку");
    return row;
  }

  update(id: number, fields: Partial<CategoryFields>): CategoryRow {
    const row = this.updateStmt.get({
      id,
      slug: fields.slug ?? null,
      name: fields.name ?? null,
      sizeSet: fields.sizeSet ?? null,
      sortOrder: fields.sortOrder ?? null,
    });
    if (!row) throw new Error(`Категория ${id} не найдена`);
    return row;
  }

  delete(id: number): void {
    this.deleteStmt.run(id);
  }
}
