import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { route } from "@/server/http/route";

/** Данные дашборда: счётчики, маленькие остатки, последние заказы. */
export const GET = route(async () => {
  const admin = await requireAdmin();
  return getContainer().adminDashboardService.get(admin);
});
