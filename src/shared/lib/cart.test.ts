import { describe, expect, it } from "vitest";
import type { CartItemDto } from "@/shared/dto";
import {
  EMPTY_CART,
  addLine,
  parseStoredLines,
  removeLine,
  setLineQuantity,
  summarizeCart,
  toCartLines,
} from "@/shared/lib/cart";
import { toMoneyDto } from "@/shared/lib/money";

const item = (variantId: number, priceKop: number, quantity: number): CartItemDto => ({
  id: variantId,
  variantId,
  productId: variantId,
  productSlug: `p-${variantId}`,
  name: `Товар ${variantId}`,
  size: "M",
  color: { name: "Чёрный", hex: "#111111" },
  image: null,
  unitPrice: toMoneyDto(priceKop),
  quantity,
  lineTotal: toMoneyDto(priceKop * quantity),
  stock: 5,
  available: true,
});

describe("клиентский пересчёт корзины", () => {
  const cart = summarizeCart([item(1, 499_900, 2), item(2, 219_900, 1)]);

  it("summarizeCart считает количество и итог", () => {
    expect(cart.count).toBe(3);
    expect(cart.subtotal).toEqual({ amountKop: 1_219_700, formatted: "12 197 ₽" });
    expect(summarizeCart([])).toEqual(EMPTY_CART);
  });

  it("setLineQuantity сразу меняет строку и итог", () => {
    const next = setLineQuantity(cart, 1, 3);
    expect(next.items[0].quantity).toBe(3);
    expect(next.items[0].lineTotal.amountKop).toBe(1_499_700);
    expect(next.subtotal.amountKop).toBe(1_719_600);
    expect(next.count).toBe(4);
  });

  it("removeLine убирает позицию и пересчитывает", () => {
    const next = removeLine(cart, 1);
    expect(next.items.map((i) => i.variantId)).toEqual([2]);
    expect(next.subtotal.amountKop).toBe(219_900);
  });

  it("toCartLines оставляет только вариант и количество (без цен)", () => {
    expect(toCartLines(cart)).toEqual([
      { variantId: 1, quantity: 2 },
      { variantId: 2, quantity: 1 },
    ]);
  });

  it("parseStoredLines берёт из localStorage только корректные строки", () => {
    expect(
      parseStoredLines([
        { variantId: 1, quantity: 2 },
        { variantId: "2", quantity: 1 },
        { variantId: 3, quantity: 0 },
        { variantId: 4, quantity: 500 },
        { variantId: 5.5, quantity: 1 },
        null,
        { variantId: 6, quantity: 1, price: 1 },
      ]),
    ).toEqual([
      { variantId: 1, quantity: 2 },
      { variantId: 6, quantity: 1 },
    ]);
    expect(parseStoredLines("мусор")).toEqual([]);
    expect(parseStoredLines(undefined)).toEqual([]);
  });

  it("addLine суммирует с существующей строкой или добавляет новую", () => {
    const lines = [{ variantId: 1, quantity: 1 }];
    expect(addLine(lines, 1, 2)).toEqual([{ variantId: 1, quantity: 3 }]);
    expect(addLine(lines, 2, 1)).toEqual([
      { variantId: 1, quantity: 1 },
      { variantId: 2, quantity: 1 },
    ]);
  });
});
