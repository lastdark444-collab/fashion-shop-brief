import { beforeEach, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError } from "@/server/errors";
import {
  createTestContainer,
  pickSoldOutVariant,
  pickVariant,
  registerUser,
} from "@/server/testing/test-utils";

describe("CartService", () => {
  let container: ReturnType<typeof createTestContainer>;
  let userId: number;

  beforeEach(async () => {
    container = createTestContainer();
    userId = (await registerUser(container)).id;
  });

  const cart = () => container.cartService;

  it("пустая корзина", () => {
    expect(cart().getCart(userId)).toMatchObject({
      items: [],
      count: 0,
      subtotal: { amountKop: 0, formatted: "0 ₽" },
    });
  });

  it("добавляет позицию: цена из БД, фото, цвет и размер", () => {
    const variant = pickVariant(container.db, 2);
    const result = cart().addItem(userId, { variantId: variant.id, quantity: 2 });

    expect(result.items).toHaveLength(1);
    const [item] = result.items;
    expect(item.variantId).toBe(variant.id);
    expect(item.quantity).toBe(2);
    expect(item.unitPrice.amountKop).toBe(variant.price_kop);
    expect(item.lineTotal.amountKop).toBe(variant.price_kop * 2);
    expect(item.image?.url).toMatch(/^\/media\/products\/[0-9a-f-]{36}-800\.webp$/);
    expect(item.color.name).toBeTruthy();
    expect(result.subtotal.amountKop).toBe(variant.price_kop * 2);
    expect(result.count).toBe(2);
  });

  it("повторное добавление того же варианта увеличивает количество", () => {
    const variant = pickVariant(container.db, 3);
    cart().addItem(userId, { variantId: variant.id, quantity: 1 });
    const result = cart().addItem(userId, { variantId: variant.id, quantity: 2 });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].quantity).toBe(3);
  });

  it("считает итог по нескольким позициям", () => {
    const a = pickVariant(container.db, 2);
    const b = pickVariant(container.db, 1, a.product_id);
    cart().addItem(userId, { variantId: a.id, quantity: 2 });
    const result = cart().addItem(userId, { variantId: b.id, quantity: 1 });
    expect(result.subtotal.amountKop).toBe(a.price_kop * 2 + b.price_kop);
    expect(result.count).toBe(3);
  });

  it("не даёт положить больше остатка", () => {
    const variant = pickVariant(container.db, 1);
    expect(() =>
      cart().addItem(userId, { variantId: variant.id, quantity: variant.stock + 1 }),
    ).toThrow(ConflictError);
  });

  it("распроданный вариант не добавляется", () => {
    const soldOut = pickSoldOutVariant(container.db);
    expect(() => cart().addItem(userId, { variantId: soldOut.id, quantity: 1 })).toThrow(
      /закончился/,
    );
  });

  it("неизвестный вариант — 404", () => {
    expect(() => cart().addItem(userId, { variantId: 999_999, quantity: 1 })).toThrow(
      NotFoundError,
    );
  });

  it("меняет количество и удаляет позицию", () => {
    const variant = pickVariant(container.db, 3);
    const itemId = cart().addItem(userId, { variantId: variant.id, quantity: 1 }).items[0].id;

    const updated = cart().updateQuantity(userId, itemId, 3);
    expect(updated.items[0].quantity).toBe(3);
    expect(updated.subtotal.amountKop).toBe(variant.price_kop * 3);

    expect(() => cart().updateQuantity(userId, itemId, variant.stock + 1)).toThrow(ConflictError);

    expect(cart().removeItem(userId, itemId).items).toHaveLength(0);
    expect(() => cart().removeItem(userId, itemId)).toThrow(NotFoundError);
  });

  it("чужую позицию нельзя изменить или удалить", async () => {
    const variant = pickVariant(container.db, 1);
    const itemId = cart().addItem(userId, { variantId: variant.id, quantity: 1 }).items[0].id;
    const other = await registerUser(container, "boris@example.com");

    expect(() => cart().updateQuantity(other.id, itemId, 1)).toThrow(NotFoundError);
    expect(() => cart().removeItem(other.id, itemId)).toThrow(NotFoundError);
    expect(cart().getCart(userId).items).toHaveLength(1);
  });

  it("replaceCart заменяет содержимое, пропускает лишнее и обрезает по остатку", () => {
    const a = pickVariant(container.db, 1);
    const b = pickVariant(container.db, 2, a.product_id);
    const soldOut = pickSoldOutVariant(container.db);
    cart().addItem(userId, { variantId: a.id, quantity: 1 });

    const result = cart().replaceCart(userId, [
      { variantId: b.id, quantity: 1 },
      { variantId: b.id, quantity: 1 },
      { variantId: soldOut.id, quantity: 1 },
      { variantId: 999_999, quantity: 1 },
    ]);

    expect(result.items.map((i) => [i.variantId, i.quantity])).toEqual([[b.id, 2]]);

    const clamped = cart().replaceCart(userId, [{ variantId: b.id, quantity: 99 }]);
    expect(clamped.items[0].quantity).toBe(b.stock);
  });

  it("mergeGuestCart складывает гостевую корзину с серверной", () => {
    const a = pickVariant(container.db, 3);
    const b = pickVariant(container.db, 1, a.product_id);
    cart().addItem(userId, { variantId: a.id, quantity: 1 });

    const result = cart().mergeGuestCart(userId, [
      { variantId: a.id, quantity: 2 },
      { variantId: b.id, quantity: 1 },
    ]);

    const quantities = Object.fromEntries(result.items.map((i) => [i.variantId, i.quantity]));
    expect(quantities).toEqual({ [a.id]: 3, [b.id]: 1 });
  });

  describe("previewCart (гостевая корзина)", () => {
    it("считает цены и сумму по БД и ничего не пишет", () => {
      const a = pickVariant(container.db, 2);
      const b = pickVariant(container.db, 1, a.product_id);
      const result = cart().previewCart([
        { variantId: a.id, quantity: 2 },
        { variantId: b.id, quantity: 1 },
      ]);

      expect(result.items.map((i) => [i.id, i.variantId, i.quantity])).toEqual([
        [a.id, a.id, 2],
        [b.id, b.id, 1],
      ]);
      expect(result.items[0].unitPrice.amountKop).toBe(a.price_kop);
      expect(result.items[0].image?.url).toMatch(/^\/media\/products\/[0-9a-f-]{36}-800\.webp$/);
      expect(result.subtotal.amountKop).toBe(a.price_kop * 2 + b.price_kop);
      expect(result.count).toBe(3);
      const rows = container.db.prepare("SELECT COUNT(*) AS n FROM cart_items").get() as {
        n: number;
      };
      expect(rows.n).toBe(0);
    });

    it("складывает повторы, обрезает по остатку, выкидывает распроданное и несуществующее", () => {
      const a = pickVariant(container.db, 2);
      const soldOut = pickSoldOutVariant(container.db);
      const result = cart().previewCart([
        { variantId: a.id, quantity: 1 },
        { variantId: a.id, quantity: 99 },
        { variantId: soldOut.id, quantity: 1 },
        { variantId: 999_999, quantity: 1 },
      ]);
      expect(result.items.map((i) => [i.variantId, i.quantity])).toEqual([[a.id, a.stock]]);
    });

    it("пустой список — пустая корзина", () => {
      expect(cart().previewCart([])).toMatchObject({ items: [], count: 0 });
    });
  });

  describe("товар сняли с публикации («Недоступно»)", () => {
    const unpublish = (productId: number) =>
      container.db.prepare("UPDATE products SET status = 'draft' WHERE id = ?").run(productId);

    it("позиция остаётся с пометкой и не входит в сумму, счётчик и заказ", () => {
      const a = pickVariant(container.db, 2);
      const b = pickVariant(container.db, 1, a.product_id);
      cart().addItem(userId, { variantId: a.id, quantity: 2 });
      cart().addItem(userId, { variantId: b.id, quantity: 1 });
      unpublish(b.product_id);

      const result = cart().getCart(userId);
      expect(result.items.map((i) => [i.variantId, i.available])).toEqual([
        [a.id, true],
        [b.id, false],
      ]);
      expect(result.subtotal.amountKop).toBe(a.price_kop * 2);
      expect(result.count).toBe(2);

      const order = container.orderService.checkout(userId);
      expect(order.items.map((i) => i.variantId)).toEqual([a.id]);
      expect(order.total.amountKop).toBe(a.price_kop * 2);
    });

    it("только недоступные позиции — оформить нельзя", () => {
      const a = pickVariant(container.db, 1);
      cart().addItem(userId, { variantId: a.id, quantity: 1 });
      unpublish(a.product_id);
      expect(() => container.orderService.checkout(userId)).toThrow(
        /нет товаров, которые можно купить/,
      );
    });

    it("недоступное нельзя добавить или изменить", () => {
      const a = pickVariant(container.db, 2);
      const itemId = cart().addItem(userId, { variantId: a.id, quantity: 1 }).items[0].id;
      unpublish(a.product_id);
      expect(() => cart().addItem(userId, { variantId: a.id, quantity: 1 })).toThrow(NotFoundError);
      expect(() => cart().updateQuantity(userId, itemId, 2)).toThrow(ConflictError);
      expect(cart().removeItem(userId, itemId).items).toHaveLength(0);
    });

    it("гостевая корзина показывает недоступное; при слиянии оно отбрасывается с сообщением", () => {
      const a = pickVariant(container.db, 2);
      const b = pickVariant(container.db, 1, a.product_id);
      unpublish(b.product_id);

      const preview = cart().previewCart([
        { variantId: a.id, quantity: 1 },
        { variantId: b.id, quantity: 1 },
      ]);
      expect(preview.items.find((i) => i.variantId === b.id)?.available).toBe(false);
      expect(preview.subtotal.amountKop).toBe(a.price_kop);

      const merged = cart().mergeGuestCart(userId, [
        { variantId: a.id, quantity: 1 },
        { variantId: b.id, quantity: 1 },
      ]);
      expect(merged.items.map((i) => i.variantId)).toEqual([a.id]);
      expect(merged.notice).toMatch(/больше не продаётся/);
    });
  });
});
