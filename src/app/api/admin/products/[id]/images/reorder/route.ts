import { imageReorderSchema } from "@/shared/schemas/admin";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readIdParam } from "@/server/http/params";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

/** Порядок фото цвета: { colorId, imageIds } — первое на карточке, второе при наведении. */
export const PATCH = route(
  async (request, { params }: RouteContext<"/api/admin/products/[id]/images/reorder">) => {
    const admin = await requireAdmin();
    const id = await readIdParam(params);
    const input = parseInput(imageReorderSchema, await readJson(request));
    return getContainer().adminProductService.reorderImages(admin, id, input);
  },
);
