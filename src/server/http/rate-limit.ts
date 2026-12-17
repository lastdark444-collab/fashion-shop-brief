import { getContainer } from "@/server/container";
import { TooManyRequestsError } from "@/server/errors";
import type { RateRule } from "@/server/lib/rate-limiter";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

export type AuthAction = "login" | "register" | "verify" | "resend";

/**
 * Лимиты запросов входа и подтверждения почты (ТЗ 6.1): по IP и по почте.
 * Правила кода (60 секунд между отправками, 5 кодов в час, 5 попыток на код) проверяет
 * VerificationService по БД; здесь — защита от перебора и рассылки по чужим адресам.
 */
export const AUTH_RATE_LIMITS: Record<AuthAction, { ip: RateRule[]; email: RateRule[] }> = {
  login: {
    ip: [{ limit: 30, windowMs: 15 * MINUTE_MS }],
    email: [{ limit: 10, windowMs: 15 * MINUTE_MS }],
  },
  register: {
    ip: [{ limit: 10, windowMs: HOUR_MS }],
    email: [{ limit: 5, windowMs: HOUR_MS }],
  },
  verify: {
    ip: [{ limit: 30, windowMs: 15 * MINUTE_MS }],
    email: [{ limit: 15, windowMs: 15 * MINUTE_MS }],
  },
  // Для любой почты, даже незнакомой, — те же 60 секунд и 5 в час, что у кода: ответ не выдаёт аккаунт
  resend: {
    ip: [{ limit: 20, windowMs: HOUR_MS }],
    email: [
      { limit: 1, windowMs: MINUTE_MS },
      { limit: 5, windowMs: HOUR_MS },
    ],
  },
};

/**
 * IP клиента. Next.js сам проставляет x-forwarded-for; за прокси (Cloudflare Tunnel) — адрес посетителя.
 * Заголовок можно подделать, поэтому лимит по почте важнее: он не зависит от IP.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

function enforce(scope: string, rules: RateRule[]): void {
  const { rateLimiter } = getContainer();
  for (const rule of rules) {
    const decision = rateLimiter.consume(`${scope}:${rule.windowMs}`, rule);
    if (!decision.allowed) throw new TooManyRequestsError(decision.retryAfterSec);
  }
}

/** До разбора тела: ограничивает частоту запросов с одного IP. */
export function limitByIp(request: Request, action: AuthAction): void {
  enforce(`${action}:ip:${clientIp(request)}`, AUTH_RATE_LIMITS[action].ip);
}

/** После разбора тела: ограничивает частоту запросов на одну почту. */
export function limitByEmail(action: AuthAction, email: string): void {
  enforce(`${action}:email:${email}`, AUTH_RATE_LIMITS[action].email);
}
