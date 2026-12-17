import { variantsSchema } from "@/shared/schemas/admin";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readIdParam } from "@/server/http/params";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

/** Сетка «цвет × размер → остаток»; null — размера нет в продаже. */
export const PUT = route(
  async (request, { params }: RouteContext<"/api/admin/products/[id]/variants">) => {
    const admin = await requireAdmin();
    const id = await readIdParam(params);
    const input = parseInput(variantsSchema, await readJson(request));
    return getContainer().adminProductService.setVariants(admin, id, input);
  },
);
