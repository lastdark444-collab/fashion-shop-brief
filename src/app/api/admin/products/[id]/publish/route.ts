import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readIdParam } from "@/server/http/params";
import { route } from "@/server/http/route";

/** Публикация — только при выполненном чек-листе (иначе 409 со списком недостающего). */
export const POST = route(
  async (_request, { params }: RouteContext<"/api/admin/products/[id]/publish">) => {
    const admin = await requireAdmin();
    return getContainer().adminProductService.publish(admin, await readIdParam(params));
  },
);
