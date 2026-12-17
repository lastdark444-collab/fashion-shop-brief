import { getContainer } from "@/server/container";
import { route } from "@/server/http/route";
import { clearSessionCookie, getSessionToken } from "@/server/http/session";

/** Выход: сессия удаляется из БД, cookie стирается. Для гостя — тоже 200. */
export const POST = route(async () => {
  const token = await getSessionToken();
  if (token) getContainer().authService.logout(token);
  await clearSessionCookie();
  return { ok: true };
});
