import { adminOrderQuerySchema } from "@/shared/schemas/admin";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readQuery } from "@/server/http/params";
import { route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

/** Заказы: фильтр по статусу, поиск по номеру и почте, страницы по 20. */
export const GET = route(async (request) => {
  const admin = await requireAdmin();
  const query = parseInput(adminOrderQuerySchema, readQuery(request));
  return getContainer().adminOrderService.list(admin, query);
});
