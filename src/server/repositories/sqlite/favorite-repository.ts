import type { Db } from "@/server/db/connection";
import type { FavoriteRepository } from "@/server/repositories/interfaces";

export class SqliteFavoriteRepository implements FavoriteRepository {
  private readonly list;
  private readonly insert;
  private readonly deleteOne;

  constructor(db: Db) {
    this.list = db.prepare<[number], { product_id: number }>(
      "SELECT product_id FROM favorites WHERE user_id = ? ORDER BY rowid DESC",
    );
    this.insert = db.prepare<[number, number]>(
      "INSERT INTO favorites (user_id, product_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
    );
    this.deleteOne = db.prepare<[number, number]>(
      "DELETE FROM favorites WHERE user_id = ? AND product_id = ?",
    );
  }

  listProductIds(userId: number): number[] {
    return this.list.all(userId).map((row) => row.product_id);
  }

  add(userId: number, productId: number): void {
    this.insert.run(userId, productId);
  }

  remove(userId: number, productId: number): void {
    this.deleteOne.run(userId, productId);
  }
}
