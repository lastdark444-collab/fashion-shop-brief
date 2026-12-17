import { describe, expect, it } from "vitest";
import { ORDER_STATUSES } from "@/config/order-status";
import { OrderStatusPolicy } from "@/server/domain/order-status-policy";
import { ProductReadiness } from "@/server/domain/product-readiness";
import type { ReadinessInput } from "@/server/domain/product-readiness";
import { ConflictError } from "@/server/errors";

const ready: ReadinessInput = {
  name: "Кардиган",
  description: "Мягкий трикотаж",
  priceKop: 499_900,
  categoryId: 1,
  colorIds: [1, 2],
  imageCountByColor: new Map([
    [1, 2],
    [2, 1],
  ]),
  activeVariantCount: 3,
};

describe("ProductReadiness — чек-лист публикации", () => {
  it("всё выполнено — можно публиковать", () => {
    const readiness = new ProductReadiness(ready);
    expect(readiness.ready).toBe(true);
    expect(readiness.missing).toEqual([]);
    expect(() => readiness.assertReady()).not.toThrow();
  });

  const gaps: Array<[string, Partial<ReadinessInput>]> = [
    ["description", { description: "  " }],
    ["category", { categoryId: null }],
    ["colors", { colorIds: [], imageCountByColor: new Map() }],
    ["photos", { imageCountByColor: new Map([[1, 2]]) }],
    ["sizes", { activeVariantCount: 0 }],
  ];

  it.each(gaps)("не хватает «%s» — публикация запрещена с 409", (key, patch) => {
    const readiness = new ProductReadiness({ ...ready, ...patch });
    expect(readiness.ready).toBe(false);
    expect(readiness.missing.map((item) => item.key)).toContain(key);
    expect(() => readiness.assertReady()).toThrow(ConflictError);
  });

  it("считает, у скольких цветов нет фото", () => {
    const readiness = new ProductReadiness({ ...ready, imageCountByColor: new Map() });
    expect(readiness.items.find((item) => item.key === "photos")?.label).toBe(
      "Фото у каждого цвета (без фото: 2)",
    );
  });
});

describe("OrderStatusPolicy — переходы статусов заказа", () => {
  const policy = new OrderStatusPolicy();
  const allowed = [
    ["paid", "processing"],
    ["processing", "shipped"],
    ["shipped", "completed"],
    ["paid", "cancelled"],
    ["processing", "cancelled"],
  ] as const;

  it.each(allowed)("%s → %s разрешён", (from, to) => {
    expect(policy.canTransition(from, to)).toBe(true);
    expect(() => policy.assertTransition(from, to)).not.toThrow();
  });

  it("все остальные переходы запрещены с 409", () => {
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        if (allowed.some(([a, b]) => a === from && b === to)) continue;
        expect(policy.canTransition(from, to)).toBe(false);
        expect(() => policy.assertTransition(from, to)).toThrow(ConflictError);
      }
    }
  });

  it("остатки возвращаются только при отмене", () => {
    expect(policy.returnsStock("cancelled")).toBe(true);
    expect(policy.returnsStock("shipped")).toBe(false);
  });
});
