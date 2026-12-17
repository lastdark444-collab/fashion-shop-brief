import type { Db } from "@/server/db/connection";
import type { CartRepository } from "@/server/repositories/interfaces";
import type { CartItemRow, CartLineRow } from "@/server/repositories/rows";
import {
  VARIANT_LINE_COLUMNS,
  VARIANT_LINE_JOINS,
} from "@/server/repositories/sqlite/variant-line-sql";

export class SqliteCartRepository implements CartRepository {
  private readonly lines;
  private readonly item;
  private readonly byVariant;
  private readonly upsertStmt;
  private readonly setQty;
  private readonly removeStmt;
  private readonly clearStmt;

  constructor(db: Db) {
    this.lines = db.prepare<[number], CartLineRow>(`
      SELECT ci.id, ci.user_id, ci.quantity, ${VARIANT_LINE_COLUMNS}
      FROM cart_items ci
      JOIN product_variants v ON v.id = ci.variant_id
      ${VARIANT_LINE_JOINS}
      WHERE ci.user_id = ?
      ORDER BY ci.id
    `);
    this.item = db.prepare<[number, number], CartItemRow>(
      "SELECT * FROM cart_items WHERE user_id = ? AND id = ?",
    );
    this.byVariant = db.prepare<[number, number], CartItemRow>(
      "SELECT * FROM cart_items WHERE user_id = ? AND variant_id = ?",
    );
    this.upsertStmt = db.prepare<[number, number, number]>(`
      INSERT INTO cart_items (user_id, variant_id, quantity) VALUES (?, ?, ?)
      ON CONFLICT (user_id, variant_id) DO UPDATE SET quantity = excluded.quantity
    `);
    this.setQty = db.prepare<[number, number]>("UPDATE cart_items SET quantity = ? WHERE id = ?");
    this.removeStmt = db.prepare<[number, number]>(
      "DELETE FROM cart_items WHERE user_id = ? AND id = ?",
    );
    this.clearStmt = db.prepare<[number]>("DELETE FROM cart_items WHERE user_id = ?");
  }

  findLines(userId: number): CartLineRow[] {
    return this.lines.all(userId);
  }

  findItem(userId: number, itemId: number): CartItemRow | undefined {
    return this.item.get(userId, itemId);
  }

  findByVariant(userId: number, variantId: number): CartItemRow | undefined {
    return this.byVariant.get(userId, variantId);
  }

  upsert(userId: number, variantId: number, quantity: number): void {
    this.upsertStmt.run(userId, variantId, quantity);
  }

  setQuantity(itemId: number, quantity: number): void {
    this.setQty.run(quantity, itemId);
  }

  remove(userId: number, itemId: number): boolean {
    return this.removeStmt.run(userId, itemId).changes > 0;
  }

  clear(userId: number): void {
    this.clearStmt.run(userId);
  }
}
