import type { MoneyDto } from "@/shared/dto";
import { formatPrice } from "@/shared/lib/format";

export interface PricedLine {
  priceKop: number;
  quantity: number;
}

/**
 * Сумма позиций в копейках. Одна функция на сервер (итог корзины и заказа)
 * и клиент (мгновенный пересчёт корзины до ответа сервера).
 */
export function calculateTotalKop(lines: readonly PricedLine[]): number {
  return lines.reduce((sum, line) => sum + line.priceKop * line.quantity, 0);
}

export function toMoneyDto(amountKop: number): MoneyDto {
  return { amountKop, formatted: formatPrice(amountKop) };
}
