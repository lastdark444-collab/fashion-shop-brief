import type { Db } from "@/server/db/connection";
import type { VariantRepository } from "@/server/repositories/interfaces";
import type {
  LowStockRow,
  ProductVariantRow,
  VariantInfoRow,
  VariantLineRow,
} from "@/server/repositories/rows";
import {
  VARIANT_LINE_COLUMNS,
  VARIANT_LINE_JOINS,
} from "@/server/repositories/sqlite/variant-line-sql";

const SELECT_INFO = `
  SELECT v.id, v.product_id, p.name AS product_name, p.status AS product_status, p.price_kop,
         pc.name AS color_name, v.size, v.stock, v.is_active
  FROM product_variants v
  JOIN products p ON p.id = v.product_id
  JOIN product_colors pc ON pc.id = v.color_id
`;

export class SqliteVariantRepository implements VariantRepository {
  private readonly byId;
  private readonly byIds;
  private readonly lines;
  private readonly decrement;
  private readonly increment;
  private readonly byProduct;
  private readonly upsertStmt;
  private readonly activeStmt;
  private readonly deleteStmt;
  private readonly ordered;
  private readonly low;

  constructor(db: Db) {
    this.lines = db.prepare<[string], VariantLineRow>(`
      SELECT ${VARIANT_LINE_COLUMNS}
      FROM product_variants v
      ${VARIANT_LINE_JOINS}
      WHERE v.id IN (SELECT value FROM json_each(?))
    `);
    this.byId = db.prepare<[number], VariantInfoRow>(`${SELECT_INFO} WHERE v.id = ?`);
    this.byIds = db.prepare<[string], VariantInfoRow>(
      `${SELECT_INFO} WHERE v.id IN (SELECT value FROM json_each(?))`,
    );
    this.decrement = db.prepare<{ id: number; quantity: number }>(
      "UPDATE product_variants SET stock = stock - @quantity WHERE id = @id AND stock >= @quantity",
    );
    this.increment = db.prepare<{ id: number; quantity: number }>(
      "UPDATE product_variants SET stock = stock + @quantity WHERE id = @id",
    );
    this.byProduct = db.prepare<[number], ProductVariantRow>(
      "SELECT * FROM product_variants WHERE product_id = ? ORDER BY color_id, id",
    );
    this.upsertStmt = db.prepare<[number, number, string, number]>(`
      INSERT INTO product_variants (product_id, color_id, size, stock, is_active) VALUES (?, ?, ?, ?, 1)
      ON CONFLICT (product_id, color_id, size) DO UPDATE SET stock = excluded.stock, is_active = 1
    `);
    this.activeStmt = db.prepare<[number, number]>(
      "UPDATE product_variants SET is_active = ? WHERE id = ?",
    );
    this.deleteStmt = db.prepare<[number]>("DELETE FROM product_variants WHERE id = ?");
    this.ordered = db.prepare<[number], { found: number }>(
      "SELECT EXISTS (SELECT 1 FROM order_items WHERE variant_id = ?) AS found",
    );
    this.low = db.prepare<[number, number], LowStockRow>(`
      SELECT v.id AS variant_id, p.id AS product_id, p.name AS product_name,
             pc.name AS color_name, v.size, v.stock
      FROM product_variants v
      JOIN products p ON p.id = v.product_id
      JOIN product_colors pc ON pc.id = v.color_id
      WHERE v.is_active = 1 AND p.status != 'archived' AND v.stock <= ?
      ORDER BY v.stock, p.name, pc.sort_order, v.id
      LIMIT ?
    `);
  }

  findById(id: number): VariantInfoRow | undefined {
    return this.byId.get(id);
  }

  findByIds(ids: number[]): VariantInfoRow[] {
    return ids.length === 0 ? [] : this.byIds.all(JSON.stringify(ids));
  }

  findLines(ids: number[]): VariantLineRow[] {
    return ids.length === 0 ? [] : this.lines.all(JSON.stringify(ids));
  }

  decrementStock(id: number, quantity: number): boolean {
    return this.decrement.run({ id, quantity }).changes === 1;
  }

  incrementStock(id: number, quantity: number): void {
    this.increment.run({ id, quantity });
  }

  listByProduct(productId: number): ProductVariantRow[] {
    return this.byProduct.all(productId);
  }

  upsert(productId: number, colorId: number, size: string, stock: number): void {
    this.upsertStmt.run(productId, colorId, size, stock);
  }

  setActive(id: number, active: boolean): void {
    this.activeStmt.run(active ? 1 : 0, id);
  }

  delete(id: number): void {
    this.deleteStmt.run(id);
  }

  isOrdered(id: number): boolean {
    return this.ordered.get(id)?.found === 1;
  }

  lowStock(threshold: number, limit: number): LowStockRow[] {
    return this.low.all(threshold, limit);
  }
}
