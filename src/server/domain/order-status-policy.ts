import { ORDER_STATUS_LABELS, ORDER_TRANSITIONS } from "@/config/order-status";
import type { OrderStatus } from "@/config/order-status";
import { ConflictError } from "@/server/errors";

/**
 * Переходы статусов заказа (ТЗ 4.7):
 *   paid → processing → shipped → completed, paid → cancelled, processing → cancelled.
 * Остальные запрещены — 409.
 */
export class OrderStatusPolicy {
  allowedFrom(status: OrderStatus): OrderStatus[] {
    return [...ORDER_TRANSITIONS[status]];
  }

  canTransition(from: OrderStatus, to: OrderStatus): boolean {
    return ORDER_TRANSITIONS[from].includes(to);
  }

  assertTransition(from: OrderStatus, to: OrderStatus): void {
    if (this.canTransition(from, to)) return;
    throw new ConflictError(
      `Нельзя перевести заказ из статуса «${ORDER_STATUS_LABELS[from]}» в «${ORDER_STATUS_LABELS[to]}»`,
    );
  }

  /** При отмене остатки возвращаются на склад. */
  returnsStock(to: OrderStatus): boolean {
    return to === "cancelled";
  }
}
