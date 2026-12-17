import type { Db } from "@/server/db/connection";
import type { NewProductImage, ProductImageRepository } from "@/server/repositories/interfaces";
import type { ProductImageRow } from "@/server/repositories/rows";

export class SqliteProductImageRepository implements ProductImageRepository {
  private readonly byProduct;
  private readonly byColor;
  private readonly byId;
  private readonly insert;
  private readonly updateStmt;
  private readonly sortStmt;
  private readonly deleteStmt;
  private readonly fileNames;

  constructor(db: Db) {
    this.byProduct = db.prepare<[number], ProductImageRow>(`
      SELECT i.* FROM product_images i JOIN product_colors pc ON pc.id = i.color_id
      WHERE i.product_id = ? ORDER BY pc.sort_order, pc.id, i.sort_order, i.id
    `);
    this.byColor = db.prepare<[number], ProductImageRow>(
      "SELECT * FROM product_images WHERE color_id = ? ORDER BY sort_order, id",
    );
    this.byId = db.prepare<[number], ProductImageRow>("SELECT * FROM product_images WHERE id = ?");
    this.insert = db.prepare<
      [number, number, string, string, number, number, number],
      ProductImageRow
    >(`
      INSERT INTO product_images (product_id, color_id, file_name, alt, sort_order, width, height)
      VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *
    `);
    this.updateStmt = db.prepare<[string, string | null, string | null, string | null, number]>(
      "UPDATE product_images SET alt = ?, source_url = ?, author = ?, license = ? WHERE id = ?",
    );
    this.sortStmt = db.prepare<[number, number]>(
      "UPDATE product_images SET sort_order = ? WHERE id = ?",
    );
    this.deleteStmt = db.prepare<[number]>("DELETE FROM product_images WHERE id = ?");
    this.fileNames = db.prepare<[], { file_name: string }>("SELECT file_name FROM product_images");
  }

  listByProduct(productId: number): ProductImageRow[] {
    return this.byProduct.all(productId);
  }

  listByColor(colorId: number): ProductImageRow[] {
    return this.byColor.all(colorId);
  }

  findById(id: number): ProductImageRow | undefined {
    return this.byId.get(id);
  }

  create(image: NewProductImage): ProductImageRow {
    const row = this.insert.get(
      image.productId,
      image.colorId,
      image.fileName,
      image.alt,
      image.sortOrder,
      image.width,
      image.height,
    );
    if (!row) throw new Error("INSERT INTO product_images не вернул строку");
    return row;
  }

  update(
    id: number,
    fields: {
      alt: string;
      sourceUrl: string | null;
      author: string | null;
      license: string | null;
    },
  ): void {
    this.updateStmt.run(fields.alt, fields.sourceUrl, fields.author, fields.license, id);
  }

  setSortOrder(id: number, sortOrder: number): void {
    this.sortStmt.run(sortOrder, id);
  }

  delete(id: number): void {
    this.deleteStmt.run(id);
  }

  allFileNames(): string[] {
    return this.fileNames.all().map((row) => row.file_name);
  }
}
