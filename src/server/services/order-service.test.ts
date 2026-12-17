import { beforeEach, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "@/server/errors";
import {
  createTestContainer,
  pickVariant,
  registerUser,
  stockOf,
} from "@/server/testing/test-utils";

describe("OrderService", () => {
  let container: ReturnType<typeof createTestContainer>;
  let userId: number;

  beforeEach(async () => {
    container = createTestContainer();
    userId = (await registerUser(container)).id;
  });

  it("оформляет заказ: статус paid, сумма с сервера, остатки списаны, корзина пуста", () => {
    const a = pickVariant(container.db, 2);
    const b = pickVariant(container.db, 1, a.product_id);
    container.cartService.addItem(userId, { variantId: a.id, quantity: 2 });
    container.cartService.addItem(userId, { variantId: b.id, quantity: 1 });

    const order = container.orderService.checkout(userId);

    expect(order.status).toBe("paid");
    expect(order.total.amountKop).toBe(a.price_kop * 2 + b.price_kop);
    expect(order.items).toHaveLength(2);
    expect(order.items[0]).toMatchObject({
      variantId: a.id,
      quantity: 2,
      unitPrice: { amountKop: a.price_kop },
    });
    expect(order.items[0].name).toBeTruthy();
    expect(order.items[0].size).toBeTruthy();
    expect(order.items[0].colorName).toBeTruthy();
    expect(order.items[0].image?.url).toMatch(/^\/media\/products\/[0-9a-f-]{36}-800\.webp$/);
    expect(stockOf(container.db, a.id)).toBe(a.stock - 2);
    expect(stockOf(container.db, b.id)).toBe(b.stock - 1);
    expect(container.cartService.getCart(userId).items).toHaveLength(0);
  });

  it("цена в заказе фиксируется на момент покупки", () => {
    const variant = pickVariant(container.db, 1);
    container.cartService.addItem(userId, { variantId: variant.id, quantity: 1 });
    const order = container.orderService.checkout(userId);

    container.db
      .prepare("UPDATE products SET price_kop = price_kop * 2 WHERE id = ?")
      .run(variant.product_id);

    const again = container.orderService.getOrder(userId, order.id);
    expect(again.total.amountKop).toBe(variant.price_kop);
    expect(again.items[0].unitPrice.amountKop).toBe(variant.price_kop);
  });

  it("пустую корзину оформить нельзя", () => {
    expect(() => container.orderService.checkout(userId)).toThrow(ValidationError);
  });

  it("при нехватке остатка ничего не меняет и объясняет причину", () => {
    const a = pickVariant(container.db, 2);
    const b = pickVariant(container.db, 1, a.product_id);
    container.cartService.addItem(userId, { variantId: a.id, quantity: 2 });
    container.cartService.addItem(userId, { variantId: b.id, quantity: 1 });

    // Кто-то успел купить товар B, пока он лежал в корзине.
    container.db.prepare("UPDATE product_variants SET stock = 0 WHERE id = ?").run(b.id);

    expect(() => container.orderService.checkout(userId)).toThrow(ConflictError);
    expect(() => container.orderService.checkout(userId)).toThrow(/закончился/);
    expect(stockOf(container.db, a.id)).toBe(a.stock);
    expect(container.cartService.getCart(userId).items).toHaveLength(2);
    const orders = container.db.prepare("SELECT COUNT(*) AS n FROM orders").get() as { n: number };
    expect(orders.n).toBe(0);
  });

  it("заказ доступен только владельцу", async () => {
    const variant = pickVariant(container.db, 1);
    container.cartService.addItem(userId, { variantId: variant.id, quantity: 1 });
    const order = container.orderService.checkout(userId);
    const other = await registerUser(container, "boris@example.com");

    expect(container.orderService.getOrder(userId, order.id).id).toBe(order.id);
    expect(() => container.orderService.getOrder(other.id, order.id)).toThrow(NotFoundError);
    expect(() => container.orderService.getOrder(userId, 999_999)).toThrow(NotFoundError);
  });
});
