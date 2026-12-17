import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { route } from "@/server/http/route";

/** Пользователи — только просмотр. */
export const GET = route(async () => {
  const admin = await requireAdmin();
  return getContainer().adminUserService.list(admin);
});
