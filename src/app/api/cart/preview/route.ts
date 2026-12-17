import { cartLinesSchema } from "@/shared/schemas/cart";
import { getContainer } from "@/server/container";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

/**
 * Гостевая корзина: клиент присылает только { variantId, quantity } из localStorage,
 * сервер возвращает названия, фото, остатки и цены из БД. Вход не нужен, в БД ничего не пишется.
 */
export const POST = route(async (request) => {
  const { items } = parseInput(cartLinesSchema, await readJson(request));
  return getContainer().cartService.previewCart(items);
});
