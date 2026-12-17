import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { applySchema } from "@/server/db/connection";

/** users в том виде, как она была до этапа 8 (без роли и подтверждения почты). */
const LEGACY_USERS_SQL = `
CREATE TABLE users (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;

/** Каталог и заказы до этапа 9: collection вместо статуса, фото ссылками на public/, два статуса заказа. */
const LEGACY_CATALOG_SQL = `
CREATE TABLE categories (id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL);
CREATE TABLE products (
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, description TEXT NOT NULL,
  price_kop INTEGER NOT NULL CHECK (price_kop > 0),
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  collection TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE product_colors (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL, hex TEXT NOT NULL
);
CREATE TABLE product_images (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color_id INTEGER REFERENCES product_colors(id) ON DELETE SET NULL, url TEXT NOT NULL, alt TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0, source_url TEXT, author TEXT, license TEXT
);
CREATE TABLE product_variants (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color_id INTEGER NOT NULL REFERENCES product_colors(id) ON DELETE CASCADE, size TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0), UNIQUE (product_id, color_id, size)
);
CREATE TABLE orders (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL CHECK (status IN ('pending','paid')), total_kop INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE order_items (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  name_snapshot TEXT NOT NULL, price_kop INTEGER NOT NULL, quantity INTEGER NOT NULL CHECK (quantity > 0)
);
CREATE INDEX idx_products_collection ON products(collection);
CREATE INDEX idx_product_images_product_sort ON product_images(product_id, sort_order);
`;

describe("миграция БД", () => {
  it("добавляет role и email_verified_at, существующие пользователи считаются подтверждёнными", () => {
    const db = new Database(":memory:");
    db.exec(LEGACY_USERS_SQL);
    db.prepare(
      "INSERT INTO users (email, password_hash, name, created_at) VALUES (?, ?, ?, ?)",
    ).run("old@example.com", "hash", "Старый", "2026-09-01 12:00:00");

    applySchema(db);

    const user = db
      .prepare<[], { role: string; email_verified_at: string | null }>(
        "SELECT role, email_verified_at FROM users",
      )
      .get();
    expect(user).toEqual({ role: "customer", email_verified_at: "2026-09-01T12:00:00.000Z" });

    const tables = db
      .prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((t) => t.name);
    expect(tables).toContain("email_verification_codes");
  });

  it("новые пользователи после миграции не подтверждены, роль ограничена CHECK", () => {
    const db = new Database(":memory:");
    db.exec(LEGACY_USERS_SQL);
    applySchema(db);

    db.prepare("INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)").run(
      "new@example.com",
      "hash",
      "Новый",
    );
    expect(
      db.prepare("SELECT email_verified_at FROM users WHERE email = 'new@example.com'").get(),
    ).toEqual({ email_verified_at: null });
    expect(() =>
      db.prepare("UPDATE users SET role = 'superuser' WHERE email = 'new@example.com'").run(),
    ).toThrow(/CHECK/);
  });

  it("версия 2: каталог и заказы старой схемы переходят на новую без потерь заказов", () => {
    const db = new Database(":memory:");
    db.exec(LEGACY_USERS_SQL);
    db.exec(LEGACY_CATALOG_SQL);
    db.exec(`
      INSERT INTO users (email, password_hash, name) VALUES ('a@b.ru', 'h', 'А');
      INSERT INTO categories (slug, name) VALUES ('women', 'Женщины'), ('shoes', 'Обувь');
      INSERT INTO products (slug, name, description, price_kop, category_id, collection)
        VALUES ('p1', 'Платье', 'Описание', 500000, 1, 'new'), ('p2', 'Кеды', 'Описание', 300000, 2, NULL);
      INSERT INTO product_colors (product_id, name, hex) VALUES (1, 'Чёрный', '#111111');
      INSERT INTO product_images (product_id, color_id, url, alt) VALUES (1, 1, '/images/x.png', 'x');
      INSERT INTO product_variants (product_id, color_id, size, stock) VALUES (1, 1, 'M', 3);
      INSERT INTO orders (user_id, status, total_kop) VALUES (1, 'pending', 500000);
      INSERT INTO order_items (order_id, variant_id, name_snapshot, price_kop, quantity) VALUES (1, 1, 'Платье', 500000, 1);
    `);

    db.pragma("foreign_keys = ON");
    applySchema(db);

    expect(db.pragma("user_version", { simple: true })).toBe(2);
    expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
    expect(
      db.prepare("SELECT slug, size_set, is_system FROM categories ORDER BY id").all(),
    ).toEqual([
      { slug: "women", size_set: "clothing", is_system: 1 },
      { slug: "shoes", size_set: "shoes", is_system: 0 },
    ]);
    // Старых фото в новом хранилище нет — товары становятся черновиками
    expect(db.prepare("SELECT slug, status, is_new FROM products ORDER BY id").all()).toEqual([
      { slug: "p1", status: "draft", is_new: 1 },
      { slug: "p2", status: "draft", is_new: 0 },
    ]);
    expect(db.prepare("SELECT COUNT(*) AS n FROM product_images").get()).toEqual({ n: 0 });
    expect(db.prepare("SELECT is_active FROM product_variants").get()).toEqual({ is_active: 1 });
    expect(db.prepare("SELECT status FROM orders").get()).toEqual({ status: "paid" });
    expect(
      db.prepare("SELECT name_snapshot, color_snapshot, size_snapshot FROM order_items").get(),
    ).toEqual({ name_snapshot: "Платье", color_snapshot: "Чёрный", size_snapshot: "M" });
    expect(db.pragma("foreign_key_check")).toEqual([]);
  });

  it("повторный запуск ничего не ломает", () => {
    const db = new Database(":memory:");
    applySchema(db);
    applySchema(db);

    const columns = db
      .prepare<[], { name: string }>("SELECT name FROM pragma_table_info('users')")
      .all()
      .map((c) => c.name);
    expect(columns.filter((name) => name === "role")).toHaveLength(1);
    expect(columns).toContain("email_verified_at");
  });
});
