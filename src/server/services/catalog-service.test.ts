import { beforeEach, describe, expect, it } from "vitest";
import { productQuerySchema } from "@/shared/schemas/catalog";
import type { ProductQuery } from "@/shared/schemas/catalog";
import { NotFoundError } from "@/server/errors";
import { createTestContainer } from "@/server/testing/test-utils";

const query = (raw: Record<string, unknown> = {}): ProductQuery => productQuerySchema.parse(raw);

describe("CatalogService", () => {
  let container: ReturnType<typeof createTestContainer>;

  beforeEach(() => {
    container = createTestContainer();
  });

  const list = (raw?: Record<string, unknown>) => container.catalogService.listProducts(query(raw));

  it("без фильтров отдаёт все 24 товара с ценой, цветами и фото", () => {
    const result = list();
    expect(result.total).toBe(24);
    expect(result.items).toHaveLength(24);

    const card = result.items[0];
    expect(card.price.formatted).toMatch(/^\d{1,3}( \d{3})* ₽$/);
    expect(card.colors.length).toBeGreaterThanOrEqual(1);
    expect(card.images.length).toBeGreaterThanOrEqual(1);
    expect(card.images.length).toBeLessThanOrEqual(2);
  });

  it("фильтрует по категории", () => {
    const result = list({ category: "shoes" });
    expect(result.total).toBe(4);
    expect(result.items.every((item) => /лофер|кед|ботин|сандал/i.test(item.name))).toBe(true);
  });

  it("неизвестная категория — 404", () => {
    expect(() => list({ category: "nope" })).toThrow(NotFoundError);
  });

  it("collection=new — только товары «Новой коллекции»", () => {
    const fresh = list({ collection: "new" });
    expect(fresh.total).toBeGreaterThanOrEqual(4);
    expect(fresh.total).toBeLessThan(24);
  });

  it("фильтрует по цене в рублях включительно", () => {
    const result = list({ minPrice: "4999", maxPrice: "5999" });
    expect(result.total).toBeGreaterThan(0);
    for (const item of result.items) {
      expect(item.price.amountKop).toBeGreaterThanOrEqual(499_900);
      expect(item.price.amountKop).toBeLessThanOrEqual(599_900);
    }
  });

  it("фильтрует по цвету (несколько значений — ИЛИ)", () => {
    const burgundy = list({ color: "Бордовый" });
    expect(burgundy.total).toBeGreaterThan(0);
    for (const item of burgundy.items) {
      expect(item.colors.map((c) => c.name)).toContain("Бордовый");
    }
    const either = list({ color: ["Бордовый", "Оливковый"] });
    expect(either.total).toBeGreaterThan(burgundy.total);
  });

  it("фильтр по размеру учитывает только варианты в наличии", () => {
    const shoes = list({ size: "38" });
    expect(shoes.total).toBeGreaterThan(0);
    for (const item of shoes.items) {
      const detail = container.catalogService.getProduct(item.slug);
      expect(detail.variants.some((v) => v.size === "38" && v.available)).toBe(true);
    }
    expect(list({ size: "XXXL" }).total).toBe(0);
  });

  it("комбинирует фильтры", () => {
    const result = list({ category: "women", color: "Чёрный", maxPrice: "6000" });
    expect(result.total).toBeGreaterThan(0);
    for (const item of result.items) {
      expect(item.colors.map((c) => c.name)).toContain("Чёрный");
      expect(item.price.amountKop).toBeLessThanOrEqual(600_000);
    }
  });

  it("сортирует по цене в обе стороны", () => {
    const asc = list({ sort: "price_asc" }).items.map((i) => i.price.amountKop);
    const desc = list({ sort: "price_desc" }).items.map((i) => i.price.amountKop);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    expect(desc).toEqual([...asc].reverse());
  });

  it("по умолчанию новинки идут первыми", () => {
    const first = list({ pageSize: "4" }).items;
    const newSlugs = list({ collection: "new" }).items.map((i) => i.slug);
    expect(first.every((item) => newSlugs.includes(item.slug))).toBe(true);
  });

  it("пагинирует", () => {
    const page1 = list({ pageSize: "10", page: "1" });
    const page3 = list({ pageSize: "10", page: "3" });
    expect(page1.pageCount).toBe(3);
    expect(page1.items).toHaveLength(10);
    expect(page3.items).toHaveLength(4);
    expect(page1.items[0].id).not.toBe(page3.items[0].id);
  });

  it("карточка товара: категория, все фото, размеры по порядку, недоступные отмечены", () => {
    const product = container.catalogService.getProduct("odnobortnyy-bleyzer-pryamogo-siluyeta");
    expect(product.category.slug).toBe("men");
    expect(product.sizes).toEqual(["XS", "S", "M", "L", "XL"]);
    expect(product.images.length).toBeGreaterThanOrEqual(2);
    expect(product.images.length).toBeLessThanOrEqual(4);
    expect(product.variants).toHaveLength(product.colors.length * product.sizes.length);
    for (const variant of product.variants) expect(variant.available).toBe(variant.stock > 0);
  });

  it("несуществующий товар — 404", () => {
    expect(() => container.catalogService.getProduct("nope")).toThrow(NotFoundError);
  });

  it("собирает варианты фильтров", () => {
    const filters = container.catalogService.getFilters();
    expect(filters.categories.map((c) => c.slug)).toEqual([
      "women",
      "men",
      "home",
      "shoes",
      "accessories",
    ]);
    expect(filters.sizes.slice(0, 5)).toEqual(["XS", "S", "M", "L", "XL"]);
    expect(filters.sizes.at(-1)).toBe("ONE SIZE");
    expect(filters.price).toEqual({ min: 1999, max: 18999 });
  });

  it("варианты фильтров сужаются до категории", () => {
    const shoes = container.catalogService.getFilters("shoes");
    expect(shoes.sizes).toEqual(["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"]);
    expect(shoes.colors.map((c) => c.name).sort()).toEqual(
      ["Белый", "Бежевый", "Коричневый", "Чёрный"].sort(),
    );
    expect(shoes.price).toEqual({ min: 5499, max: 12499 });
    // Категории для переключения остаются все
    expect(shoes.categories).toHaveLength(5);
  });

  it("getRelated: товары той же категории без самого товара", () => {
    const product = container.catalogService.getProduct("botinki-chelsi");
    const related = container.catalogService.getRelated(product, 4);
    expect(related).toHaveLength(3);
    expect(related.map((card) => card.slug)).not.toContain("botinki-chelsi");
    expect(container.catalogService.getRelated(product, 2)).toHaveLength(2);
  });

  it("секции главной: новинки и категория в пределах лимита, карточка рядом с плиткой", () => {
    expect(container.catalogService.getNewCollection(4)).toHaveLength(4);
    expect(container.catalogService.getCategoryProducts("home", 4)).toHaveLength(4);
    expect(container.catalogService.getCategoryProducts("accessories", 10).length).toBeGreaterThan(
      0,
    );
    expect(container.catalogService.getLatestInCategory("women")?.slug).toBeTruthy();
  });

  it("getCardsByIds сохраняет порядок и пропускает несуществующие", () => {
    const belt = container.catalogService.getProduct("remen-kozhanyy").id;
    const boots = container.catalogService.getProduct("botinki-chelsi").id;
    const cards = container.catalogService.getCardsByIds([belt, 999_999, boots]);
    expect(cards.map((card) => card.slug)).toEqual(["remen-kozhanyy", "botinki-chelsi"]);
  });

  describe("видимость: черновик и архив не видны посетителям", () => {
    const setStatus = (slug: string, status: string) =>
      container.db.prepare("UPDATE products SET status = ? WHERE slug = ?").run(status, slug);

    it.each(["draft", "archived"])(
      "%s пропадает из каталога, фильтров, карточек и страницы товара",
      (status) => {
        const product = container.catalogService.getProduct("botinki-chelsi");
        setStatus("botinki-chelsi", status);

        expect(list().total).toBe(23);
        expect(list({ category: "shoes" }).items.map((i) => i.slug)).not.toContain(
          "botinki-chelsi",
        );
        expect(container.catalogService.getCardsByIds([product.id])).toEqual([]);
        expect(() => container.catalogService.getProduct("botinki-chelsi")).toThrow(NotFoundError);
        // Предпросмотр администратора (страница проверяет роль сама)
        expect(
          container.catalogService.getProduct("botinki-chelsi", { includeUnpublished: true }).id,
        ).toBe(product.id);
      },
    );

    it("фильтры и подвал строятся только из опубликованного", () => {
      container.db
        .prepare(
          "UPDATE products SET status = 'draft' WHERE category_id = (SELECT id FROM categories WHERE slug = 'shoes')",
        )
        .run();
      expect(container.catalogService.getFilters().sizes).not.toContain("44");
      expect(
        container.catalogService.listCategoriesWithProducts().map((c) => c.slug),
      ).not.toContain("shoes");
      expect(container.catalogService.listCategories().map((c) => c.slug)).toContain("shoes");
    });

    it("размер, снятый с продажи (is_active = 0), не показывается на странице товара", () => {
      const before = container.catalogService.getProduct("botinki-chelsi").variants.length;
      container.db
        .prepare(
          "UPDATE product_variants SET is_active = 0 WHERE id = (SELECT v.id FROM product_variants v JOIN products p ON p.id = v.product_id WHERE p.slug = 'botinki-chelsi' LIMIT 1)",
        )
        .run();
      expect(container.catalogService.getProduct("botinki-chelsi").variants).toHaveLength(
        before - 1,
      );
    });
  });

  it("пустая витрина: нет товаров, секции и подвал пустые, страницы не падают", () => {
    const empty = createTestContainer({ demo: false });
    expect(empty.catalogService.hasProducts()).toBe(false);
    expect(empty.catalogService.listProducts(query()).items).toEqual([]);
    expect(empty.catalogService.getNewCollection(4)).toEqual([]);
    expect(empty.catalogService.getLatestInCategory("women")).toBeUndefined();
    expect(empty.catalogService.listCategoriesWithProducts()).toEqual([]);
    expect(empty.catalogService.getFilters().price).toEqual({ min: 0, max: 0 });
    expect(empty.catalogService.listCategories()).toHaveLength(5);
  });
});
