import { colorsSchema } from "@/shared/schemas/admin";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readIdParam } from "@/server/http/params";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

/** Цвета товара целиком: с id — правка, без id — новый, отсутствующий — удаление. */
export const PUT = route(
  async (request, { params }: RouteContext<"/api/admin/products/[id]/colors">) => {
    const admin = await requireAdmin();
    const id = await readIdParam(params);
    const input = parseInput(colorsSchema, await readJson(request));
    return getContainer().adminProductService.setColors(admin, id, input);
  },
);
