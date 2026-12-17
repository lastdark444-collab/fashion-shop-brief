import type { Db } from "@/server/db/connection";
import type { ProductColorRepository } from "@/server/repositories/interfaces";
import type { ProductColorRow } from "@/server/repositories/rows";

export class SqliteProductColorRepository implements ProductColorRepository {
  private readonly byProduct;
  private readonly byId;
  private readonly insert;
  private readonly updateStmt;
  private readonly deleteStmt;
  private readonly ordered;

  constructor(db: Db) {
    this.byProduct = db.prepare<[number], ProductColorRow>(
      "SELECT * FROM product_colors WHERE product_id = ? ORDER BY sort_order, id",
    );
    this.byId = db.prepare<[number], ProductColorRow>("SELECT * FROM product_colors WHERE id = ?");
    this.insert = db.prepare<[number, string, string, number], ProductColorRow>(
      "INSERT INTO product_colors (product_id, name, hex, sort_order) VALUES (?, ?, ?, ?) RETURNING *",
    );
    this.updateStmt = db.prepare<[string, string, number, number]>(
      "UPDATE product_colors SET name = ?, hex = ?, sort_order = ? WHERE id = ?",
    );
    this.deleteStmt = db.prepare<[number]>("DELETE FROM product_colors WHERE id = ?");
    this.ordered = db.prepare<[number], { found: number }>(`
      SELECT EXISTS (
        SELECT 1 FROM order_items oi JOIN product_variants v ON v.id = oi.variant_id
        WHERE v.color_id = ?
      ) AS found
    `);
  }

  listByProduct(productId: number): ProductColorRow[] {
    return this.byProduct.all(productId);
  }

  findById(id: number): ProductColorRow | undefined {
    return this.byId.get(id);
  }

  create(
    productId: number,
    color: { name: string; hex: string; sortOrder: number },
  ): ProductColorRow {
    const row = this.insert.get(productId, color.name, color.hex, color.sortOrder);
    if (!row) throw new Error("INSERT INTO product_colors не вернул строку");
    return row;
  }

  update(id: number, color: { name: string; hex: string; sortOrder: number }): void {
    this.updateStmt.run(color.name, color.hex, color.sortOrder, id);
  }

  delete(id: number): void {
    this.deleteStmt.run(id);
  }

  hasOrders(colorId: number): boolean {
    return this.ordered.get(colorId)?.found === 1;
  }
}
