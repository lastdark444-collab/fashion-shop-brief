import { verifyEmailSchema } from "@/shared/schemas/auth";
import { getContainer } from "@/server/container";
import { limitByEmail, limitByIp } from "@/server/http/rate-limit";
import { readJson, route } from "@/server/http/route";
import { setSessionCookie } from "@/server/http/session";
import { parseInput } from "@/server/validation";

/** Проверка кода из письма: подтверждает почту и открывает сессию. */
export const POST = route(async (request) => {
  limitByIp(request, "verify");
  const input = parseInput(verifyEmailSchema, await readJson(request));
  limitByEmail("verify", input.email);
  const { user, session } = getContainer().authService.verifyEmail(input);
  await setSessionCookie(session);
  return { user };
});
