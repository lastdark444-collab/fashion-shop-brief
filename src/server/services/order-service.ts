import type { OrderDto } from "@/shared/dto";
import { calculateTotalKop } from "@/shared/lib/money";
import type { TransactionRunner } from "@/server/db/transaction";
import { ConflictError, ValidationError, NotFoundError } from "@/server/errors";
import { isLineAvailable } from "@/server/mappers/cart-mapper";
import { toOrderDto } from "@/server/mappers/order-mapper";
import type {
  CartRepository,
  OrderRepository,
  VariantRepository,
} from "@/server/repositories/interfaces";
import { notEnoughStockMessage } from "@/server/services/cart-service";

export class OrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly cart: CartRepository,
    private readonly variants: VariantRepository,
    private readonly tx: TransactionRunner,
  ) {}

  /**
   * «Оплатить»: в одной транзакции проверяет, что товары опубликованы и остатков хватает,
   * считает сумму по ценам из БД, создаёт заказ paid со снимками названия, цвета и размера,
   * списывает остатки и очищает корзину. Недоступные позиции в заказ не попадают.
   */
  checkout(userId: number): OrderDto {
    const orderId = this.tx.run(() => {
      const lines = this.cart.findLines(userId);
      if (lines.length === 0) throw new ValidationError("Корзина пуста");
      const available = lines.filter(isLineAvailable);
      if (available.length === 0) {
        throw new ValidationError("В корзине нет товаров, которые можно купить");
      }

      const variants = new Map(
        this.variants.findByIds(available.map((l) => l.variant_id)).map((v) => [v.id, v]),
      );
      const items = available.map((line) => {
        const variant = variants.get(line.variant_id);
        if (!variant) throw new ConflictError("Товар из корзины больше не продаётся");
        if (variant.stock < line.quantity) throw new ConflictError(notEnoughStockMessage(variant));
        return {
          variantId: variant.id,
          nameSnapshot: variant.product_name,
          colorSnapshot: variant.color_name,
          sizeSnapshot: variant.size,
          priceKop: variant.price_kop,
          quantity: line.quantity,
        };
      });

      const id = this.orders.create({
        userId,
        status: "paid",
        totalKop: calculateTotalKop(items),
        items,
      });
      for (const item of items) {
        if (!this.variants.decrementStock(item.variantId, item.quantity)) {
          // Остаток изменился между проверкой и списанием — откатываем всю транзакцию.
          throw new ConflictError("Остатки изменились, обновите корзину и попробуйте снова");
        }
      }
      this.cart.clear(userId);
      return id;
    });

    return this.getOrder(userId, orderId);
  }

  /** Чужой заказ выглядит как несуществующий. */
  getOrder(userId: number, orderId: number): OrderDto {
    const order = this.orders.findById(orderId);
    if (!order || order.user_id !== userId) throw new NotFoundError("Заказ не найден");
    return toOrderDto(order, this.orders.findItems(order.id));
  }
}
