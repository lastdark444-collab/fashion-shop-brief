const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Защита изменяющих запросов от CSRF (ТЗ 6.1): POST/PUT/PATCH/DELETE принимаются, только если
 * заголовок Origin совпадает с адресом сайта (Host или x-forwarded-host за прокси).
 * Браузер всегда шлёт Origin в таких запросах и не даёт странице его подделать.
 * Без Origin запрос пришёл не из браузера (curl, скрипт) — CSRF так не сделать; но если
 * браузер пометил запрос как межсайтовый (Sec-Fetch-Site: cross-site), он отклоняется.
 */
export function isSameOriginRequest(method: string, headers: Headers): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;

  const origin = headers.get("origin");
  if (!origin) return headers.get("sec-fetch-site") !== "cross-site";

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false; // «Origin: null» и прочие непонятные значения
  }

  const forwardedHost = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hosts = [forwardedHost, headers.get("host")].filter(Boolean);
  return hosts.includes(originHost);
}
