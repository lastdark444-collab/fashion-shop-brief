import { favoriteSchema } from "@/shared/schemas/favorites";
import { getContainer } from "@/server/container";
import { readJson, route } from "@/server/http/route";
import { requireCurrentUser } from "@/server/http/session";
import { parseInput } from "@/server/validation";

/** id товаров в избранном, последние добавленные первыми. */
export const GET = route(async () => {
  const user = await requireCurrentUser();
  return { productIds: getContainer().favoritesService.listIds(user.id) };
});

/** Добавить товар: body { productId }. Повторное добавление ничего не дублирует. */
export const POST = route(async (request) => {
  const user = await requireCurrentUser();
  const { productId } = parseInput(favoriteSchema, await readJson(request));
  return { productIds: getContainer().favoritesService.add(user.id, productId) };
});

/** Убрать товар: ?productId=12 */
export const DELETE = route(async (request) => {
  const user = await requireCurrentUser();
  const { productId } = parseInput(favoriteSchema, {
    productId: request.nextUrl.searchParams.get("productId"),
  });
  return { productIds: getContainer().favoritesService.remove(user.id, productId) };
});
