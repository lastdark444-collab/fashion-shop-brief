import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readIdParam } from "@/server/http/params";
import { route } from "@/server/http/route";

export const GET = route(async (_request, { params }: RouteContext<"/api/admin/orders/[id]">) => {
  const admin = await requireAdmin();
  return getContainer().adminOrderService.get(admin, await readIdParam(params));
});
