import type {
  AdminOrderDto,
  AdminOrderItemDto,
  AdminOrderListItemDto,
  OrderDto,
  OrderItemDto,
  OrderStatus,
} from "@/shared/dto";
import { parseDbDate } from "@/shared/lib/format";
import { productImageUrl } from "@/shared/lib/media";
import { toMoneyDto } from "@/shared/lib/money";
import type {
  AdminOrderListRow,
  OrderLineRow,
  OrderRow,
  UserRow,
} from "@/server/repositories/rows";

const iso = (value: string) => parseDbDate(value).toISOString();

/** Позиция заказа: название, цвет, размер и цена — как на момент покупки. */
export function toOrderItemDto(row: OrderLineRow): OrderItemDto {
  return {
    id: row.id,
    variantId: row.variant_id,
    name: row.name_snapshot,
    productSlug: row.product_slug,
    size: row.size_snapshot,
    colorName: row.color_snapshot,
    image: row.image_file
      ? { url: productImageUrl(row.image_file, "card"), alt: row.image_alt ?? row.name_snapshot }
      : null,
    unitPrice: toMoneyDto(row.price_kop),
    quantity: row.quantity,
    lineTotal: toMoneyDto(row.price_kop * row.quantity),
  };
}

export function toOrderDto(row: OrderRow, items: OrderLineRow[]): OrderDto {
  return {
    id: row.id,
    status: row.status,
    total: toMoneyDto(row.total_kop),
    createdAt: iso(row.created_at),
    items: items.map(toOrderItemDto),
  };
}

export function toAdminOrderListItemDto(row: AdminOrderListRow): AdminOrderListItemDto {
  return {
    id: row.id,
    createdAt: iso(row.created_at),
    customer: { name: row.user_name, email: row.user_email },
    itemCount: row.item_count,
    total: toMoneyDto(row.total_kop),
    status: row.status,
  };
}

function toAdminOrderItemDto(row: OrderLineRow): AdminOrderItemDto {
  return {
    id: row.id,
    productId: row.product_id,
    productSlug: row.product_slug,
    name: row.name_snapshot,
    color: row.color_snapshot,
    size: row.size_snapshot,
    quantity: row.quantity,
    unitPrice: toMoneyDto(row.price_kop),
    lineTotal: toMoneyDto(row.price_kop * row.quantity),
    thumbUrl: row.image_file ? productImageUrl(row.image_file, "thumb") : null,
  };
}

export function toAdminOrderDto(
  row: OrderRow,
  customer: UserRow,
  items: OrderLineRow[],
  allowedTransitions: OrderStatus[],
): AdminOrderDto {
  return {
    id: row.id,
    status: row.status,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    customer: { id: customer.id, name: customer.name, email: customer.email },
    items: items.map(toAdminOrderItemDto),
    total: toMoneyDto(row.total_kop),
    allowedTransitions,
  };
}
