import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readIdParam } from "@/server/http/params";
import { route } from "@/server/http/route";

/** Снять с публикации или вернуть из архива — в черновик. */
export const POST = route(
  async (_request, { params }: RouteContext<"/api/admin/products/[id]/unpublish">) => {
    const admin = await requireAdmin();
    return getContainer().adminProductService.unpublish(admin, await readIdParam(params));
  },
);
