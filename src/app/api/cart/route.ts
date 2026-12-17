import { replaceCartSchema } from "@/shared/schemas/cart";
import { getContainer } from "@/server/container";
import { readJson, route } from "@/server/http/route";
import { requireCurrentUser } from "@/server/http/session";
import { parseInput } from "@/server/validation";

/** Корзина вошедшего пользователя. */
export const GET = route(async () => {
  const user = await requireCurrentUser();
  return getContainer().cartService.getCart(user.id);
});

/** Заменить содержимое или слить с гостевой корзиной (mode: "merge"). */
export const PUT = route(async (request) => {
  const user = await requireCurrentUser();
  const { items, mode } = parseInput(replaceCartSchema, await readJson(request));
  const { cartService } = getContainer();
  return mode === "merge"
    ? cartService.mergeGuestCart(user.id, items)
    : cartService.replaceCart(user.id, items);
});
