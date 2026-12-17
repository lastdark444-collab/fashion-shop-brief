import type { OrderStatus } from "@/shared/dto";
import type { Db } from "@/server/db/connection";
import type { AdminOrderFilter, NewOrder, OrderRepository } from "@/server/repositories/interfaces";
import type { AdminOrderListRow, OrderLineRow, OrderRow } from "@/server/repositories/rows";
import { VARIANT_IMAGE_JOIN } from "@/server/repositories/sqlite/variant-line-sql";

interface ListParams {
  status: string | null;
  orderId: number | null;
  email: string | null;
}

/** Поиск: номер заказа точно (если ввели число) или часть почты покупателя. */
const LIST_WHERE = `
  FROM orders o
  JOIN users u ON u.id = o.user_id
  WHERE (@status IS NULL OR o.status = @status)
    AND (@orderId IS NULL OR o.id = @orderId)
    AND (@email IS NULL OR instr(u.email, @email) > 0)
`;

/** Транзакцию открывает сервис (через TransactionRunner), репозиторий только пишет. */
export class SqliteOrderRepository implements OrderRepository {
  private readonly insertOrder;
  private readonly insertItem;
  private readonly byId;
  private readonly items;
  private readonly page;
  private readonly countList;
  private readonly statusStmt;
  private readonly countAll;
  private readonly countFrom;
  private readonly revenue;

  constructor(db: Db) {
    this.insertOrder = db.prepare<[number, string, number], { id: number }>(
      "INSERT INTO orders (user_id, status, total_kop) VALUES (?, ?, ?) RETURNING id",
    );
    this.insertItem = db.prepare<[number, number, string, string, string, number, number]>(`
      INSERT INTO order_items
        (order_id, variant_id, name_snapshot, color_snapshot, size_snapshot, price_kop, quantity)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    this.byId = db.prepare<[number], OrderRow>("SELECT * FROM orders WHERE id = ?");
    // Название, цвет, размер и цена — снимок на момент покупки; ссылка и фото — по варианту.
    this.items = db.prepare<[number], OrderLineRow>(`
      SELECT oi.*, v.product_id, p.slug AS product_slug,
             img.file_name AS image_file, img.alt AS image_alt
      FROM order_items oi
      JOIN product_variants v ON v.id = oi.variant_id
      JOIN products p ON p.id = v.product_id
      ${VARIANT_IMAGE_JOIN}
      WHERE oi.order_id = ?
      ORDER BY oi.id
    `);
    this.page = db.prepare<[ListParams & { limit: number; offset: number }], AdminOrderListRow>(`
      SELECT o.*, u.name AS user_name, u.email AS user_email,
             (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
      ${LIST_WHERE}
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT @limit OFFSET @offset
    `);
    this.countList = db.prepare<[ListParams], { total: number }>(
      `SELECT COUNT(*) AS total ${LIST_WHERE}`,
    );
    this.statusStmt = db.prepare<[string, string, number]>(
      "UPDATE orders SET status = ?, updated_at = ? WHERE id = ?",
    );
    this.countAll = db.prepare<[], { n: number }>("SELECT COUNT(*) AS n FROM orders");
    this.countFrom = db.prepare<[string], { n: number }>(
      "SELECT COUNT(*) AS n FROM orders WHERE created_at >= ?",
    );
    this.revenue = db.prepare<[], { sum: number | null }>(
      "SELECT SUM(total_kop) AS sum FROM orders WHERE status != 'cancelled'",
    );
  }

  create(order: NewOrder): number {
    const inserted = this.insertOrder.get(order.userId, order.status, order.totalKop);
    if (!inserted) throw new Error("INSERT INTO orders не вернул id");
    for (const item of order.items) {
      this.insertItem.run(
        inserted.id,
        item.variantId,
        item.nameSnapshot,
        item.colorSnapshot,
        item.sizeSnapshot,
        item.priceKop,
        item.quantity,
      );
    }
    return inserted.id;
  }

  findById(id: number): OrderRow | undefined {
    return this.byId.get(id);
  }

  findItems(orderId: number): OrderLineRow[] {
    return this.items.all(orderId);
  }

  list(filter: AdminOrderFilter): { rows: AdminOrderListRow[]; total: number } {
    const q = filter.q?.trim().replace(/^№\s*/, "");
    const orderId = q && /^\d+$/.test(q) ? Number(q) : null;
    const params: ListParams = {
      status: filter.status ?? null,
      orderId,
      email: q && orderId === null ? q.toLowerCase() : null,
    };
    return {
      rows: this.page.all({ ...params, limit: filter.limit, offset: filter.offset }),
      total: this.countList.get(params)?.total ?? 0,
    };
  }

  updateStatus(id: number, status: OrderStatus, nowDb: string): void {
    this.statusStmt.run(status, nowDb, id);
  }

  count(): number {
    return this.countAll.get()?.n ?? 0;
  }

  countSince(sinceDb: string): number {
    return this.countFrom.get(sinceDb)?.n ?? 0;
  }

  revenueKop(): number {
    return this.revenue.get()?.sum ?? 0;
  }
}
