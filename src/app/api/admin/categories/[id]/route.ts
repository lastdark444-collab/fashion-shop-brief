import { categoryUpdateSchema } from "@/shared/schemas/admin";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readIdParam } from "@/server/http/params";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

type Context = RouteContext<"/api/admin/categories/[id]">;

/** Правка: у системной категории нельзя менять slug, набор размеров — только у пустой. */
export const PATCH = route(async (request, { params }: Context) => {
  const admin = await requireAdmin();
  const id = await readIdParam(params);
  const input = parseInput(categoryUpdateSchema, await readJson(request));
  return getContainer().adminCategoryService.update(admin, id, input);
});

/** Удалить можно только пустую несистемную категорию. */
export const DELETE = route(async (_request, { params }: Context) => {
  const admin = await requireAdmin();
  getContainer().adminCategoryService.delete(admin, await readIdParam(params));
  return { ok: true };
});
