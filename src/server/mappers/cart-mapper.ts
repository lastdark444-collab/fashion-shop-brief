import type { CartDto, CartItemDto } from "@/shared/dto";
import { productImageUrl } from "@/shared/lib/media";
import { toMoneyDto } from "@/shared/lib/money";
import type { CartLineRow, VariantLineRow } from "@/server/repositories/rows";

/** Позицию можно купить: товар опубликован и размер в продаже. */
export function isLineAvailable(
  row: Pick<VariantLineRow, "product_status" | "is_active">,
): boolean {
  return row.product_status === "published" && row.is_active === 1;
}

export function toCartItemDto(row: CartLineRow): CartItemDto {
  return {
    id: row.id,
    variantId: row.variant_id,
    productId: row.product_id,
    productSlug: row.product_slug,
    name: row.product_name,
    size: row.size,
    color: { name: row.color_name, hex: row.color_hex },
    image: row.image_file
      ? { url: productImageUrl(row.image_file, "card"), alt: row.image_alt ?? row.product_name }
      : null,
    unitPrice: toMoneyDto(row.price_kop),
    quantity: row.quantity,
    lineTotal: toMoneyDto(row.price_kop * row.quantity),
    stock: row.stock,
    available: isLineAvailable(row),
  };
}

export function toCartDto(rows: CartLineRow[], subtotalKop: number, notice?: string): CartDto {
  return {
    items: rows.map(toCartItemDto),
    count: rows.filter(isLineAvailable).reduce((sum, row) => sum + row.quantity, 0),
    subtotal: toMoneyDto(subtotalKop),
    ...(notice ? { notice } : {}),
  };
}
