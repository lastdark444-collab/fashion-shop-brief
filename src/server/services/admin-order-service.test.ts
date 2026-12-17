import { beforeEach, describe, expect, it } from "vitest";
import type { UserDto } from "@/shared/dto";
import { ConflictError, ForbiddenError } from "@/server/errors";
import {
  createAdmin,
  createTestContainer,
  pickVariant,
  registerUser,
  stockOf,
} from "@/server/testing/test-utils";
import type { TestContainer } from "@/server/testing/test-utils";

describe("AdminOrderService и категории", () => {
  let c: TestContainer;
  let admin: UserDto;
  let customer: UserDto;
  let orderId: number;
  let variant: ReturnType<typeof pickVariant>;

  beforeEach(async () => {
    c = createTestContainer();
    admin = createAdmin(c);
    customer = await registerUser(c);
    variant = pickVariant(c.db, 3);
    c.cartService.addItem(customer.id, { variantId: variant.id, quantity: 2 });
    orderId = c.orderService.checkout(customer.id).id;
  });

  it("заказ в админке: покупатель, позиции со снимками, допустимые переходы", () => {
    const order = c.adminOrderService.get(admin, orderId);
    expect(order.customer.email).toBe(customer.email);
    expect(order.items[0]).toMatchObject({ quantity: 2 });
    expect(order.items[0].color).toBeTruthy();
    expect(order.allowedTransitions).toEqual(["processing", "cancelled"]);
  });

  it("снимки позиции не меняются при правке товара", () => {
    const before = c.adminOrderService.get(admin, orderId).items[0];
    c.db
      .prepare("UPDATE products SET name = 'Новое имя', price_kop = 1 WHERE id = ?")
      .run(variant.product_id);
    c.db.prepare("UPDATE product_colors SET name = 'Новый цвет'").run();
    const after = c.adminOrderService.get(admin, orderId).items[0];
    expect(after).toMatchObject({
      name: before.name,
      color: before.color,
      unitPrice: before.unitPrice,
    });
  });

  it("paid → processing → shipped → completed; дальше менять нельзя", () => {
    expect(c.adminOrderService.changeStatus(admin, orderId, "processing").status).toBe(
      "processing",
    );
    expect(c.adminOrderService.changeStatus(admin, orderId, "shipped").status).toBe("shipped");
    expect(() => c.adminOrderService.changeStatus(admin, orderId, "cancelled")).toThrow(
      ConflictError,
    );
    const done = c.adminOrderService.changeStatus(admin, orderId, "completed");
    expect(done.allowedTransitions).toEqual([]);
  });

  it("недопустимый переход — 409, статус не меняется", () => {
    expect(() => c.adminOrderService.changeStatus(admin, orderId, "completed")).toThrow(
      ConflictError,
    );
    expect(c.adminOrderService.get(admin, orderId).status).toBe("paid");
  });

  it("отмена возвращает остатки на склад", () => {
    const stockAfterCheckout = stockOf(c.db, variant.id);
    expect(stockAfterCheckout).toBe(variant.stock - 2);
    c.adminOrderService.changeStatus(admin, orderId, "cancelled");
    expect(stockOf(c.db, variant.id)).toBe(variant.stock);
  });

  it("список: фильтр по статусу, поиск по номеру и части почты", () => {
    expect(c.adminOrderService.list(admin, { page: 1 }).total).toBe(1);
    expect(c.adminOrderService.list(admin, { page: 1, status: "shipped" }).total).toBe(0);
    expect(c.adminOrderService.list(admin, { page: 1, q: String(orderId) }).items[0].id).toBe(
      orderId,
    );
    expect(c.adminOrderService.list(admin, { page: 1, q: "ANNA@" }).total).toBe(1);
    expect(c.adminOrderService.list(admin, { page: 1, q: "nobody" }).total).toBe(0);
  });

  it("покупатель не может менять статус", () => {
    expect(() => c.adminOrderService.changeStatus(customer, orderId, "processing")).toThrow(
      ForbiddenError,
    );
  });

  it("дашборд и пользователи", () => {
    const stats = c.adminDashboardService.get(admin);
    expect(stats.products.published).toBe(24);
    expect(stats.orders.total).toBe(1);
    expect(stats.revenue.amountKop).toBe(variant.price_kop * 2);
    expect(stats.recentOrders).toHaveLength(1);
    expect(stats.lowStock.every((row) => row.stock <= 2)).toBe(true);

    const users = c.adminUserService.list(admin);
    expect(users.find((u) => u.email === customer.email)).toMatchObject({
      verified: true,
      orderCount: 1,
    });
  });

  describe("категории", () => {
    it("системные: нельзя удалить и сменить slug, переименовать можно", () => {
      const women = c.repositories.categories.findBySlug("women");
      if (!women) throw new Error("нет women");
      expect(() => c.adminCategoryService.delete(admin, women.id)).toThrow(ConflictError);
      expect(() => c.adminCategoryService.update(admin, women.id, { slug: "zhenshchiny" })).toThrow(
        /не меняется/,
      );
      expect(c.adminCategoryService.update(admin, women.id, { name: "Для неё" }).name).toBe(
        "Для неё",
      );
    });

    it("категорию с товарами удалить нельзя, пустую — можно", () => {
      const shoes = c.repositories.categories.findBySlug("shoes");
      if (!shoes) throw new Error("нет shoes");
      expect(() => c.adminCategoryService.delete(admin, shoes.id)).toThrow(/есть товары/);

      const created = c.adminCategoryService.create(admin, {
        name: "Сумки",
        slug: "sumki",
        sizeSet: "one_size",
        sortOrder: 10,
      });
      expect(created.productCount).toBe(0);
      c.adminCategoryService.delete(admin, created.id);
      expect(c.adminCategoryService.list(admin).map((cat) => cat.slug)).not.toContain("sumki");
    });

    it("набор размеров меняется только у пустой категории", () => {
      const shoes = c.repositories.categories.findBySlug("shoes");
      if (!shoes) throw new Error("нет shoes");
      expect(() => c.adminCategoryService.update(admin, shoes.id, { sizeSet: "clothing" })).toThrow(
        /нельзя сменить/,
      );
    });
  });
});
