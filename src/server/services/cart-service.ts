import type { CartDto } from "@/shared/dto";
import { MAX_ITEM_QUANTITY } from "@/shared/schemas/cart";
import type { AddCartItemInput, CartLineInput } from "@/shared/schemas/cart";
import { calculateTotalKop } from "@/shared/lib/money";
import type { TransactionRunner } from "@/server/db/transaction";
import { ConflictError, NotFoundError } from "@/server/errors";
import { isLineAvailable, toCartDto } from "@/server/mappers/cart-mapper";
import type { CartRepository, VariantRepository } from "@/server/repositories/interfaces";
import type { CartLineRow, VariantInfoRow } from "@/server/repositories/rows";

export const UNAVAILABLE_MESSAGE = "Этот товар больше не продаётся";
export const MERGE_DROPPED_NOTICE = "Часть товаров больше не продаётся и не попала в корзину";

export function notEnoughStockMessage(variant: VariantInfoRow): string {
  return variant.stock === 0
    ? `«${variant.product_name}» (${variant.color_name}, ${variant.size}) закончился`
    : `«${variant.product_name}» (${variant.color_name}, ${variant.size}): в наличии только ${variant.stock} шт.`;
}

const isVariantAvailable = (variant: VariantInfoRow) => isLineAvailable(variant);

export class CartService {
  constructor(
    private readonly cart: CartRepository,
    private readonly variants: VariantRepository,
    private readonly tx: TransactionRunner,
  ) {}

  /**
   * Цены и сумма берутся из БД, клиентские значения не используются. Товары, снятые с
   * публикации, остаются в корзине с пометкой «Недоступно» и не входят в сумму.
   */
  getCart(userId: number, notice?: string): CartDto {
    return summarize(this.cart.findLines(userId), notice);
  }

  /**
   * Гостевая корзина из localStorage: в БД ничего не пишется, но цены, фото и остатки — серверные.
   * Несуществующее и распроданное выпадает, количество обрезается по остатку;
   * снятое с публикации показывается как «Недоступно». id позиции у гостя совпадает с variantId.
   */
  previewCart(items: CartLineInput[]): CartDto {
    const quantities = sumByVariant(items);
    const lines = new Map(
      this.variants.findLines([...quantities.keys()]).map((line) => [line.variant_id, line]),
    );
    const rows: CartLineRow[] = [];
    for (const [variantId, wanted] of quantities) {
      const line = lines.get(variantId);
      if (!line) continue;
      const quantity = isLineAvailable(line)
        ? allowedQuantity(wanted, line.stock)
        : Math.min(wanted, MAX_ITEM_QUANTITY);
      if (quantity > 0) rows.push({ ...line, id: variantId, user_id: 0, quantity });
    }
    return summarize(rows);
  }

  addItem(userId: number, input: AddCartItemInput): CartDto {
    const variant = this.requireAvailableVariant(input.variantId);
    const existing = this.cart.findByVariant(userId, variant.id);
    const quantity = (existing?.quantity ?? 0) + input.quantity;
    this.assertStock(variant, quantity);
    this.cart.upsert(userId, variant.id, Math.min(quantity, MAX_ITEM_QUANTITY));
    return this.getCart(userId);
  }

  updateQuantity(userId: number, itemId: number, quantity: number): CartDto {
    const item = this.cart.findItem(userId, itemId);
    if (!item) throw new NotFoundError("Позиция корзины не найдена");
    const variant = this.variants.findById(item.variant_id);
    if (!variant || !isVariantAvailable(variant)) throw new ConflictError(UNAVAILABLE_MESSAGE);
    this.assertStock(variant, quantity);
    this.cart.setQuantity(item.id, quantity);
    return this.getCart(userId);
  }

  removeItem(userId: number, itemId: number): CartDto {
    if (!this.cart.remove(userId, itemId)) throw new NotFoundError("Позиция корзины не найдена");
    return this.getCart(userId);
  }

  /** PUT /api/cart: содержимое целиком заменяется переданным. */
  replaceCart(userId: number, items: CartLineInput[]): CartDto {
    this.tx.run(() => {
      this.cart.clear(userId);
      this.writeLines(userId, sumByVariant(items));
    });
    return this.getCart(userId);
  }

  /**
   * Слияние гостевой корзины после входа: количества складываются с серверными.
   * Товары, которых уже нет на сайте, отбрасываются — с сообщением в ответе.
   */
  mergeGuestCart(userId: number, items: CartLineInput[]): CartDto {
    const dropped = this.tx.run(() => {
      const merged = sumByVariant([
        ...this.cart
          .findLines(userId)
          .filter(isLineAvailable)
          .map((l) => ({ variantId: l.variant_id, quantity: l.quantity })),
        ...items,
      ]);
      return this.writeLines(userId, merged);
    });
    return this.getCart(userId, dropped > 0 ? MERGE_DROPPED_NOTICE : undefined);
  }

  /**
   * Мягкая запись для синхронизации: несуществующие и снятые с продажи варианты пропускаются,
   * количество обрезается по остатку, распроданное не добавляется.
   * Возвращает, сколько позиций отброшено потому, что товара больше нет в продаже.
   */
  private writeLines(userId: number, quantities: Map<number, number>): number {
    const variants = new Map(
      this.variants.findByIds([...quantities.keys()]).map((variant) => [variant.id, variant]),
    );
    let dropped = 0;
    for (const [variantId, wanted] of quantities) {
      const variant = variants.get(variantId);
      if (!variant || !isVariantAvailable(variant)) {
        dropped++;
        continue;
      }
      const quantity = allowedQuantity(wanted, variant.stock);
      if (quantity > 0) this.cart.upsert(userId, variantId, quantity);
    }
    return dropped;
  }

  private requireAvailableVariant(variantId: number): VariantInfoRow {
    const variant = this.variants.findById(variantId);
    if (!variant || !isVariantAvailable(variant)) throw new NotFoundError(UNAVAILABLE_MESSAGE);
    return variant;
  }

  private assertStock(variant: VariantInfoRow, quantity: number): void {
    if (quantity > variant.stock) throw new ConflictError(notEnoughStockMessage(variant));
  }
}

function summarize(lines: CartLineRow[], notice?: string): CartDto {
  const subtotal = calculateTotalKop(
    lines
      .filter(isLineAvailable)
      .map((line) => ({ priceKop: line.price_kop, quantity: line.quantity })),
  );
  return toCartDto(lines, subtotal, notice);
}

/** Сколько можно положить: не больше остатка и лимита на позицию. */
function allowedQuantity(wanted: number, stock: number): number {
  return Math.max(0, Math.min(wanted, stock, MAX_ITEM_QUANTITY));
}

function sumByVariant(items: CartLineInput[]): Map<number, number> {
  const result = new Map<number, number>();
  for (const item of items) {
    result.set(item.variantId, (result.get(item.variantId) ?? 0) + item.quantity);
  }
  return result;
}
