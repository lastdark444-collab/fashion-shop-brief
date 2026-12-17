import type { Db } from "@/server/db/connection";
import { SCHEMA_VERSION } from "@/server/db/schema";

function columnsOf(db: Db, table: string): Set<string> {
  const rows = db
    .prepare<[string], { name: string }>("SELECT name FROM pragma_table_info(?)")
    .all(table);
  return new Set(rows.map((row) => row.name));
}

/**
 * Версия 1 (этап 8, подтверждение почты): users.role и users.email_verified_at.
 * Пользователи, зарегистрированные до появления подтверждения, считаются подтверждёнными.
 */
function migrateToV1(db: Db): void {
  const userColumns = columnsOf(db, "users");
  if (!userColumns.has("role")) {
    db.exec(
      "ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin'))",
    );
  }
  if (!userColumns.has("email_verified_at")) {
    db.exec("ALTER TABLE users ADD COLUMN email_verified_at TEXT");
    db.exec("UPDATE users SET email_verified_at = strftime('%Y-%m-%dT%H:%M:%fZ', created_at)");
  }
}

/**
 * Версия 2 (этап 9, админка):
 * - categories: size_set, sort_order, is_system (women, men, home);
 * - products: status и is_new вместо collection, updated_at. Таблица пересобирается:
 *   у старых товаров нет фото в новом хранилище, поэтому они становятся черновиками;
 * - product_colors.sort_order, product_variants.is_active;
 * - product_images: файлы в UPLOAD_DIR вместо ссылок на public/ — старые записи удаляются,
 *   таблицу заново создаёт SCHEMA_SQL;
 * - orders: новые статусы и updated_at; order_items: снимки цвета и размера.
 * Пересборка таблиц — по процедуре SQLite (внешние ключи выключены, после — проверка).
 */
function migrateToV2(db: Db): void {
  // Таблицы, которых ещё нет, создаст SCHEMA_SQL — мигрировать в них нечего
  const columns = (table: string) => columnsOf(db, table);
  const lacks = (table: string, column: string) => {
    const existing = columns(table);
    return existing.size > 0 && !existing.has(column);
  };
  const has = (table: string, column: string) => columns(table).has(column);

  if (lacks("categories", "size_set")) {
    db.exec(`
      ALTER TABLE categories ADD COLUMN size_set TEXT NOT NULL DEFAULT 'clothing'
        CHECK (size_set IN ('clothing','shoes','one_size'));
      UPDATE categories SET size_set = CASE slug
        WHEN 'shoes' THEN 'shoes' WHEN 'accessories' THEN 'one_size' ELSE 'clothing' END;
    `);
  }
  if (lacks("categories", "sort_order")) {
    db.exec(`
      ALTER TABLE categories ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
      UPDATE categories SET sort_order = id;
    `);
  }
  if (lacks("categories", "is_system")) {
    db.exec(`
      ALTER TABLE categories ADD COLUMN is_system INTEGER NOT NULL DEFAULT 0;
      UPDATE categories SET is_system = 1 WHERE slug IN ('women', 'men', 'home');
    `);
  }

  if (has("products", "collection")) {
    db.exec(`
      DROP INDEX IF EXISTS idx_products_collection;
      CREATE TABLE products_v2 (
        id          INTEGER PRIMARY KEY,
        slug        TEXT NOT NULL UNIQUE,
        name        TEXT NOT NULL,
        description TEXT NOT NULL,
        price_kop   INTEGER NOT NULL CHECK (price_kop > 0),
        category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
        status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
        is_new      INTEGER NOT NULL DEFAULT 0,
        created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO products_v2 (id, slug, name, description, price_kop, category_id, status, is_new, created_at, updated_at)
        SELECT id, slug, name, description, price_kop, category_id, 'draft',
               CASE WHEN collection = 'new' THEN 1 ELSE 0 END, created_at, created_at
        FROM products;
      DROP TABLE products;
      ALTER TABLE products_v2 RENAME TO products;
    `);
  }

  if (lacks("product_colors", "sort_order")) {
    db.exec(`
      ALTER TABLE product_colors ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
      UPDATE product_colors SET sort_order = id;
    `);
  }

  if (has("product_images", "url")) {
    db.exec(`
      DROP INDEX IF EXISTS idx_product_images_product_sort;
      DROP TABLE product_images;
    `);
  }

  if (lacks("product_variants", "is_active")) {
    db.exec("ALTER TABLE product_variants ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1");
  }

  if (lacks("orders", "updated_at")) {
    db.exec(`
      CREATE TABLE orders_v2 (
        id         INTEGER PRIMARY KEY,
        user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        status     TEXT NOT NULL DEFAULT 'paid'
                   CHECK (status IN ('paid','processing','shipped','completed','cancelled')),
        total_kop  INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO orders_v2 (id, user_id, status, total_kop, created_at, updated_at)
        SELECT id, user_id, 'paid', total_kop, created_at, created_at FROM orders;
      DROP TABLE orders;
      ALTER TABLE orders_v2 RENAME TO orders;
    `);
  }

  if (lacks("order_items", "color_snapshot")) {
    db.exec(`
      CREATE TABLE order_items_v2 (
        id             INTEGER PRIMARY KEY,
        order_id       INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        variant_id     INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
        name_snapshot  TEXT NOT NULL,
        color_snapshot TEXT NOT NULL,
        size_snapshot  TEXT NOT NULL,
        price_kop      INTEGER NOT NULL,
        quantity       INTEGER NOT NULL CHECK (quantity > 0)
      );
      INSERT INTO order_items_v2
        (id, order_id, variant_id, name_snapshot, color_snapshot, size_snapshot, price_kop, quantity)
        SELECT oi.id, oi.order_id, oi.variant_id, oi.name_snapshot,
               COALESCE(pc.name, '—'), COALESCE(v.size, '—'), oi.price_kop, oi.quantity
        FROM order_items oi
        LEFT JOIN product_variants v ON v.id = oi.variant_id
        LEFT JOIN product_colors pc ON pc.id = v.color_id;
      DROP TABLE order_items;
      ALTER TABLE order_items_v2 RENAME TO order_items;
    `);
  }
}

const STEPS: Array<{ version: number; run: (db: Db) => void }> = [
  { version: 1, run: migrateToV1 },
  { version: 2, run: migrateToV2 },
];

/**
 * Доводит уже созданную БД до SCHEMA_VERSION (номер хранится в PRAGMA user_version).
 * Шаги идемпотентны: проверяют, каких колонок нет. Внешние ключи на время пересборки
 * таблиц выключаются (внутри транзакции это сделать нельзя), после — проверка целостности.
 */
export function migrateDatabase(db: Db): void {
  const current = Number(db.pragma("user_version", { simple: true }));
  const pending = STEPS.filter((step) => step.version > current);
  if (pending.length === 0) return;

  db.pragma("foreign_keys = OFF");
  try {
    db.transaction(() => {
      for (const step of pending) step.run(db);
      const broken = db.pragma("foreign_key_check") as unknown[];
      if (broken.length > 0) {
        throw new Error(`Миграция нарушила внешние ключи: ${JSON.stringify(broken.slice(0, 5))}`);
      }
      db.pragma(`user_version = ${SCHEMA_VERSION}`);
    })();
  } finally {
    db.pragma("foreign_keys = ON");
  }
}
