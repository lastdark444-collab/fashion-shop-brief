import { loginSchema } from "@/shared/schemas/auth";
import { getContainer } from "@/server/container";
import { limitByEmail, limitByIp } from "@/server/http/rate-limit";
import { readJson, route } from "@/server/http/route";
import { setSessionCookie } from "@/server/http/session";
import { parseInput } from "@/server/validation";

/**
 * Вход. Неверная почта и неверный пароль дают одну и ту же ошибку.
 * Почта не подтверждена — 403 EMAIL_NOT_VERIFIED с данными для шага ввода кода.
 */
export const POST = route(async (request) => {
  limitByIp(request, "login");
  const input = parseInput(loginSchema, await readJson(request));
  limitByEmail("login", input.email);
  const { user, session } = await getContainer().authService.login(input);
  await setSessionCookie(session);
  return { user };
});
