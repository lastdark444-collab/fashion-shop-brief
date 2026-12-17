import { addCartItemSchema } from "@/shared/schemas/cart";
import { getContainer } from "@/server/container";
import { readJson, route } from "@/server/http/route";
import { requireCurrentUser } from "@/server/http/session";
import { parseInput } from "@/server/validation";

/** Добавить позицию (количество суммируется с уже лежащим в корзине). */
export const POST = route(async (request) => {
  const user = await requireCurrentUser();
  const input = parseInput(addCartItemSchema, await readJson(request));
  return getContainer().cartService.addItem(user.id, input);
});
