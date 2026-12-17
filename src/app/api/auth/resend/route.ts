import { resendCodeSchema } from "@/shared/schemas/auth";
import { getContainer } from "@/server/container";
import { limitByEmail, limitByIp } from "@/server/http/rate-limit";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

/** Повторная отправка кода. Ответ одинаковый для любых адресов: не раскрывает, есть ли аккаунт. */
export const POST = route(async (request) => {
  limitByIp(request, "resend");
  const { email } = parseInput(resendCodeSchema, await readJson(request));
  limitByEmail("resend", email);
  return { verification: await getContainer().verificationService.resend(email) };
});
