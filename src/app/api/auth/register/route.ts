import { registerSchema } from "@/shared/schemas/auth";
import { getContainer } from "@/server/container";
import { limitByEmail, limitByIp } from "@/server/http/rate-limit";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

/**
 * Регистрация: пользователь с неподтверждённой почтой, на почту уходит код.
 * Сессия не создаётся — её открывает POST /api/auth/verify.
 */
export const POST = route(async (request) => {
  limitByIp(request, "register");
  const input = parseInput(registerSchema, await readJson(request));
  limitByEmail("register", input.email);
  return { verification: await getContainer().authService.register(input) };
});
