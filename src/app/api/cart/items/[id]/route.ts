import { cartItemIdSchema, updateCartItemSchema } from "@/shared/schemas/cart";
import { getContainer } from "@/server/container";
import { readJson, route } from "@/server/http/route";
import { requireCurrentUser } from "@/server/http/session";
import { parseInput } from "@/server/validation";

type Context = RouteContext<"/api/cart/items/[id]">;

/** Изменить количество позиции. */
export const PATCH = route(async (request, context: Context) => {
  const user = await requireCurrentUser();
  const { id } = parseInput(cartItemIdSchema, await context.params);
  const { quantity } = parseInput(updateCartItemSchema, await readJson(request));
  return getContainer().cartService.updateQuantity(user.id, id, quantity);
});

/** Удалить позицию. */
export const DELETE = route(async (_request, context: Context) => {
  const user = await requireCurrentUser();
  const { id } = parseInput(cartItemIdSchema, await context.params);
  return getContainer().cartService.removeItem(user.id, id);
});
