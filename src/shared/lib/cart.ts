import type { CartDto, CartItemDto } from "@/shared/dto";
import type { CartLineInput } from "@/shared/schemas/cart";
import { MAX_CART_LINES, MAX_ITEM_QUANTITY } from "@/shared/lib/limits";
import { calculateTotalKop, toMoneyDto } from "@/shared/lib/money";

export const EMPTY_CART: CartDto = { items: [], count: 0, subtotal: toMoneyDto(0) };

/** Итог и счётчик по доступным позициям — та же формула, что на сервере. «Недоступно» не считается. */
export function summarizeCart(items: CartItemDto[]): CartDto {
  const available = items.filter((item) => item.available);
  return {
    items,
    count: available.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: toMoneyDto(
      calculateTotalKop(
        available.map((item) => ({ priceKop: item.unitPrice.amountKop, quantity: item.quantity })),
      ),
    ),
  };
}

/** Новое количество позиции (для мгновенного пересчёта до ответа сервера). */
export function setLineQuantity(cart: CartDto, variantId: number, quantity: number): CartDto {
  return summarizeCart(
    cart.items.map((item) =>
      item.variantId === variantId
        ? { ...item, quantity, lineTotal: toMoneyDto(item.unitPrice.amountKop * quantity) }
        : item,
    ),
  );
}

export function removeLine(cart: CartDto, variantId: number): CartDto {
  return summarizeCart(cart.items.filter((item) => item.variantId !== variantId));
}

/** Строки для localStorage и API: только вариант и количество, без цен. */
export function toCartLines(cart: CartDto): CartLineInput[] {
  return cart.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity }));
}

const isPositiveInt = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value > 0;

/**
 * Строки гостевой корзины из localStorage: их можно отредактировать руками, поэтому
 * берём только корректные. Без Zod, чтобы не тянуть его в клиентский бандл каждой страницы.
 */
export function parseStoredLines(value: unknown): CartLineInput[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (line): line is CartLineInput =>
        typeof line === "object" &&
        line !== null &&
        isPositiveInt((line as CartLineInput).variantId) &&
        isPositiveInt((line as CartLineInput).quantity) &&
        (line as CartLineInput).quantity <= MAX_ITEM_QUANTITY,
    )
    .slice(0, MAX_CART_LINES)
    .map(({ variantId, quantity }) => ({ variantId, quantity }));
}

/** Добавляет количество к строке варианта или новую строку в конец. */
export function addLine(
  lines: CartLineInput[],
  variantId: number,
  quantity: number,
): CartLineInput[] {
  const existing = lines.find((line) => line.variantId === variantId);
  return existing
    ? lines.map((line) =>
        line.variantId === variantId ? { ...line, quantity: line.quantity + quantity } : line,
      )
    : [...lines, { variantId, quantity }];
}
