import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { registerSchema } from "@/shared/schemas/auth";
import { productQuerySchema, searchParamsToObject } from "@/shared/schemas/catalog";
import { formatPrice, pluralize } from "@/shared/lib/format";
import { compareSizes } from "@/shared/lib/sizes";
import { calculateTotalKop } from "@/shared/lib/money";
import { openDatabase } from "@/server/db/connection";
import { seedDemoProducts } from "@/server/db/demo";
import { PRODUCT_PHOTOS } from "@/server/db/demo-data";
import { SeedError, seedAdmin, seedCategories } from "@/server/db/seed";
import { fakeHasher } from "@/server/testing/test-utils";
import { ConflictError, NotFoundError, ValidationError, toHttpError } from "@/server/errors";
import { parseInput } from "@/server/validation";

describe("formatPrice", () => {
  it("форматирует копейки в «4 999 ₽» с неразрывными пробелами", () => {
    expect(formatPrice(499_900)).toBe("4 999 ₽");
    expect(formatPrice(1_899_900)).toBe("18 999 ₽");
    expect(formatPrice(99_900)).toBe("999 ₽");
    expect(formatPrice(12_345)).toBe("123,45 ₽");
    expect(formatPrice(0)).toBe("0 ₽");
  });
});

describe("pluralize", () => {
  const forms = ["товар", "товара", "товаров"] as const;
  it.each([
    [1, "товар"],
    [2, "товара"],
    [5, "товаров"],
    [11, "товаров"],
    [21, "товар"],
    [104, "товара"],
  ])("%i → %s", (n, expected) => expect(pluralize(n, forms)).toBe(expected));
});

describe("calculateTotalKop", () => {
  it("суммирует цену × количество", () => {
    expect(calculateTotalKop([])).toBe(0);
    expect(
      calculateTotalKop([
        { priceKop: 499_900, quantity: 2 },
        { priceKop: 219_900, quantity: 1 },
      ]),
    ).toBe(1_219_700);
  });
});

describe("compareSizes", () => {
  it("буквенные по росту, затем числовые, затем ONE SIZE", () => {
    expect(["XL", "ONE SIZE", "38", "S", "36", "XS"].sort(compareSizes)).toEqual([
      "XS",
      "S",
      "XL",
      "36",
      "38",
      "ONE SIZE",
    ]);
  });
});

describe("Zod-схемы и parseInput", () => {
  it("нормализует email и собирает ошибки по полям", () => {
    expect(
      parseInput(registerSchema, {
        name: " Анна ",
        email: " Anna@Example.COM ",
        password: "12345678",
      }),
    ).toEqual({ name: "Анна", email: "anna@example.com", password: "12345678" });

    try {
      parseInput(registerSchema, { name: "", email: "bad", password: "123" });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      const fields = (error as ValidationError).fields;
      expect(Object.keys(fields).sort()).toEqual(["email", "name", "password"]);
      expect(fields.password).toEqual(["Минимум 8 символов"]);
    }
  });

  it("разбирает query каталога: повторы и запятые, рубли, сортировка по умолчанию", () => {
    const params = new URLSearchParams("size=S&size=M,L&color=Чёрный&minPrice=1000&sort=");
    expect(productQuerySchema.parse(searchParamsToObject(params))).toEqual({
      size: ["S", "M", "L"],
      color: ["Чёрный"],
      minPrice: 1000,
      sort: "new",
      page: 1,
      pageSize: 24,
    });
    expect(() => parseInput(productQuerySchema, { sort: "random" })).toThrow(ValidationError);
    expect(() => parseInput(productQuerySchema, { minPrice: "5000", maxPrice: "1000" })).toThrow(
      ValidationError,
    );
  });
});

describe("toHttpError", () => {
  it("переводит ошибки приложения в статус и тело", () => {
    expect(toHttpError(new NotFoundError("Товар не найден"))).toEqual({
      status: 404,
      body: { error: { code: "NOT_FOUND", message: "Товар не найден" } },
    });
    expect(toHttpError(new ValidationError("Ошибка", { email: ["Некорректный email"] }))).toEqual({
      status: 400,
      body: {
        error: {
          code: "VALIDATION_ERROR",
          message: "Ошибка",
          fields: { email: ["Некорректный email"] },
        },
      },
    });
  });

  it("передаёт ошибки полей и у других ошибок (409 занятый email)", () => {
    const error = new ConflictError("Email занят", { email: ["Email занят"] });
    expect(toHttpError(error)).toEqual({
      status: 409,
      body: {
        error: { code: "CONFLICT", message: "Email занят", fields: { email: ["Email занят"] } },
      },
    });
  });

  it("неизвестные ошибки не раскрывает", () => {
    const original = console.error;
    console.error = () => {};
    try {
      const result = toHttpError(new Error("SQLITE_BUSY: secret details"));
      expect(result.status).toBe(500);
      expect(result.body.error.message).not.toContain("SQLITE");
    } finally {
      console.error = original;
    }
  });
});

describe("db:seed — только служебное", () => {
  const admin = { email: "Admin@Example.com", password: "very-strong-password", production: false };
  const options = (overrides: Partial<Parameters<typeof seedAdmin>[1]> = {}) => ({
    ...admin,
    hasher: fakeHasher,
    now: new Date("2026-10-01T10:00:00.000Z"),
    ...overrides,
  });
  const count = (db: ReturnType<typeof openDatabase>, table: string) =>
    (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

  it("5 категорий с наборами размеров, системные — women, men, home; повторный запуск не дублирует", () => {
    const db = openDatabase(":memory:");
    expect(seedCategories(db)).toBe(5);
    expect(seedCategories(db)).toBe(5);
    const rows = db
      .prepare<[], { slug: string; size_set: string; is_system: number }>(
        "SELECT slug, size_set, is_system FROM categories ORDER BY sort_order",
      )
      .all();
    expect(rows).toEqual([
      { slug: "women", size_set: "clothing", is_system: 1 },
      { slug: "men", size_set: "clothing", is_system: 1 },
      { slug: "home", size_set: "clothing", is_system: 1 },
      { slug: "shoes", size_set: "shoes", is_system: 0 },
      { slug: "accessories", size_set: "one_size", is_system: 0 },
    ]);
    expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
  });

  it("ни одного товара, заказа и покупателя — только администратор", async () => {
    const db = openDatabase(":memory:");
    seedCategories(db);
    expect(await seedAdmin(db, options())).toEqual({
      status: "created",
      email: "admin@example.com",
    });

    expect(count(db, "products")).toBe(0);
    expect(count(db, "orders")).toBe(0);
    const users = db
      .prepare<
        [],
        { email: string; role: string; email_verified_at: string | null; password_hash: string }
      >("SELECT email, role, email_verified_at, password_hash FROM users")
      .all();
    expect(users).toEqual([
      {
        email: "admin@example.com",
        role: "admin",
        email_verified_at: "2026-10-01T10:00:00.000Z",
        password_hash: "hashed:very-strong-password",
      },
    ]);
  });

  it("повторный запуск не перезаписывает пароль администратора", async () => {
    const db = openDatabase(":memory:");
    await seedAdmin(db, options());
    expect(await seedAdmin(db, options({ password: "another-password-123" }))).toEqual({
      status: "exists",
      email: "admin@example.com",
    });
    expect(db.prepare("SELECT password_hash FROM users").get()).toEqual({
      password_hash: "hashed:very-strong-password",
    });
  });

  it("без ADMIN_EMAIL/ADMIN_PASSWORD: в разработке пропуск, в production — отказ", async () => {
    const db = openDatabase(":memory:");
    expect((await seedAdmin(db, options({ email: undefined }))).status).toBe("skipped");
    await expect(seedAdmin(db, options({ email: undefined, production: true }))).rejects.toThrow(
      SeedError,
    );
  });

  it("в production пароль администратора короче 12 символов не принимается", async () => {
    const db = openDatabase(":memory:");
    await expect(
      seedAdmin(db, options({ password: "short-pass", production: true })),
    ).rejects.toThrow(/не короче 12/);
    expect(count(db, "users")).toBe(0);
  });
});

describe("db:demo — демо-товары для разработки", () => {
  const image = () => ({ fileName: `${crypto.randomUUID()}.webp`, width: 1600, height: 2000 });

  it("24 опубликованных товара с цветами, фото по цветам и вариантами; повторный запуск не дублирует", () => {
    const db = openDatabase(":memory:");
    seedCategories(db);
    expect(seedDemoProducts(db, image)).toEqual({ products: 24, created: 24 });
    expect(seedDemoProducts(db, image)).toEqual({ products: 24, created: 0 });

    const perProduct = db
      .prepare<
        [],
        { status: string; colors: number; images: number; variants: number; uncovered: number }
      >(
        `SELECT p.status,
           (SELECT COUNT(*) FROM product_colors c WHERE c.product_id = p.id) AS colors,
           (SELECT COUNT(*) FROM product_images i WHERE i.product_id = p.id) AS images,
           (SELECT COUNT(*) FROM product_variants v WHERE v.product_id = p.id) AS variants,
           (SELECT COUNT(*) FROM product_colors c WHERE c.product_id = p.id
              AND NOT EXISTS (SELECT 1 FROM product_images i WHERE i.color_id = c.id)) AS uncovered
         FROM products p`,
      )
      .all();
    for (const row of perProduct) {
      expect(row.status).toBe("published");
      expect(row.colors).toBeGreaterThanOrEqual(1);
      expect(row.images).toBeGreaterThanOrEqual(2);
      expect(row.images).toBeLessThanOrEqual(4);
      expect(row.variants).toBeGreaterThan(0);
      // Готов к публикации: у каждого цвета есть фото
      expect(row.uncovered).toBe(0);
    }
  });

  it("файлы готовых фото лежат в public/", () => {
    for (const [slug, photos] of Object.entries(PRODUCT_PHOTOS)) {
      for (const photo of Object.values(photos ?? {})) {
        if (!photo) continue;
        expect(fs.existsSync(path.join("public/images/products", slug, photo.file))).toBe(true);
      }
    }
  });
});
