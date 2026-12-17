import { imageUpdateSchema } from "@/shared/schemas/admin";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readIdParam } from "@/server/http/params";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

type Context = RouteContext<"/api/admin/images/[id]">;

/** alt и источник фото (ссылка, автор, лицензия). */
export const PATCH = route(async (request, { params }: Context) => {
  const admin = await requireAdmin();
  const id = await readIdParam(params);
  const input = parseInput(imageUpdateSchema, await readJson(request));
  return getContainer().adminProductService.updateImage(admin, id, input);
});

/** Удаление фото вместе с файлами. */
export const DELETE = route(async (_request, { params }: Context) => {
  const admin = await requireAdmin();
  return getContainer().adminProductService.deleteImage(admin, await readIdParam(params));
});
