import { productUpdateSchema } from "@/shared/schemas/admin";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readIdParam } from "@/server/http/params";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

type Context = RouteContext<"/api/admin/products/[id]">;

export const GET = route(async (_request, { params }: Context) => {
  const admin = await requireAdmin();
  return getContainer().adminProductService.get(admin, await readIdParam(params));
});

/** Правка основного; status: "draft" | "archived" — в черновик или в архив. */
export const PATCH = route(async (request, { params }: Context) => {
  const admin = await requireAdmin();
  const id = await readIdParam(params);
  const input = parseInput(productUpdateSchema, await readJson(request));
  return getContainer().adminProductService.update(admin, id, input);
});

/** Удаление вместе с фото — только для товара без заказов (иначе 409: только архив). */
export const DELETE = route(async (_request, { params }: Context) => {
  const admin = await requireAdmin();
  await getContainer().adminProductService.delete(admin, await readIdParam(params));
  return { ok: true };
});
