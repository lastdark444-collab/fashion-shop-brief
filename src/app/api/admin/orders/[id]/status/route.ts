import { orderStatusSchema } from "@/shared/schemas/admin";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readIdParam } from "@/server/http/params";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

/** Смена статуса по допустимым переходам (иначе 409); отмена возвращает остатки. */
export const PATCH = route(
  async (request, { params }: RouteContext<"/api/admin/orders/[id]/status">) => {
    const admin = await requireAdmin();
    const id = await readIdParam(params);
    const { status } = parseInput(orderStatusSchema, await readJson(request));
    return getContainer().adminOrderService.changeStatus(admin, id, status);
  },
);
