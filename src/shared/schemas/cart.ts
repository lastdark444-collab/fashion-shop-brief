import { z } from "@/shared/schemas/zod";
import { MAX_CART_LINES, MAX_ITEM_QUANTITY } from "@/shared/lib/limits";

export { MAX_ITEM_QUANTITY };

const id = z.coerce
  .number({ error: "Некорректный товар" })
  .int({ error: "Некорректный товар" })
  .positive({ error: "Некорректный товар" });
const quantity = z.coerce
  .number({ error: "Количество должно быть числом" })
  .int({ error: "Количество должно быть целым" })
  .min(1, { error: "Минимум 1 шт." })
  .max(MAX_ITEM_QUANTITY, { error: `Максимум ${MAX_ITEM_QUANTITY} шт.` });

export const addCartItemSchema = z.object({
  variantId: id,
  quantity: quantity.default(1),
});

export const updateCartItemSchema = z.object({ quantity });

export const cartItemIdSchema = z.object({ id });

/** Строки гостевой корзины из localStorage: POST /api/cart/preview. */
export const cartLinesSchema = z.object({
  items: z.array(z.object({ variantId: id, quantity })).max(MAX_CART_LINES),
});

/**
 * PUT /api/cart. replace — заменить содержимое целиком,
 * merge — сложить с серверной корзиной (гостевая корзина после входа).
 */
export const replaceCartSchema = cartLinesSchema.extend({
  mode: z.enum(["replace", "merge"]).default("replace"),
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
export type ReplaceCartInput = z.infer<typeof replaceCartSchema>;
export type CartLineInput = z.infer<typeof cartLinesSchema>["items"][number];
