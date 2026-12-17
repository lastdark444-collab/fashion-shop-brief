import { describe, expect, it } from "vitest";
import { TooManyRequestsError, toHttpError } from "@/server/errors";
import { isSameOriginRequest } from "@/server/http/origin";
import { RateLimiter } from "@/server/lib/rate-limiter";
import { fixedClock } from "@/server/testing/test-utils";

describe("isSameOriginRequest (проверка Origin)", () => {
  const headers = (values: Record<string, string>) => new Headers(values);

  it("безопасные методы не проверяются", () => {
    expect(isSameOriginRequest("GET", headers({ origin: "https://evil.example" }))).toBe(true);
  });

  it("POST со своего сайта принимается", () => {
    expect(
      isSameOriginRequest(
        "POST",
        headers({ origin: "http://localhost:3000", host: "localhost:3000" }),
      ),
    ).toBe(true);
  });

  it("за прокси сверяется с x-forwarded-host", () => {
    expect(
      isSameOriginRequest(
        "PATCH",
        headers({
          origin: "https://seam.trycloudflare.com",
          host: "localhost:3000",
          "x-forwarded-host": "seam.trycloudflare.com",
        }),
      ),
    ).toBe(true);
  });

  it("запрос с чужого сайта отклоняется", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      expect(
        isSameOriginRequest(
          method,
          headers({ origin: "https://evil.example", host: "localhost:3000" }),
        ),
      ).toBe(false);
    }
  });

  it("порт тоже должен совпадать", () => {
    expect(
      isSameOriginRequest(
        "POST",
        headers({ origin: "http://localhost:4000", host: "localhost:3000" }),
      ),
    ).toBe(false);
  });

  it("Origin: null и мусор отклоняются", () => {
    expect(isSameOriginRequest("POST", headers({ origin: "null", host: "localhost:3000" }))).toBe(
      false,
    );
  });

  it("без Origin: не из браузера — принимается, межсайтовый по Sec-Fetch-Site — нет", () => {
    expect(isSameOriginRequest("POST", headers({ host: "localhost:3000" }))).toBe(true);
    expect(
      isSameOriginRequest(
        "POST",
        headers({ host: "localhost:3000", "sec-fetch-site": "cross-site" }),
      ),
    ).toBe(false);
  });
});

describe("RateLimiter", () => {
  const rule = { limit: 3, windowMs: 60_000 };

  it("пропускает до лимита, дальше — отказ со временем ожидания", () => {
    const clock = fixedClock("2026-10-01T10:00:00.000Z");
    const limiter = new RateLimiter(clock);

    expect(limiter.consume("login:ip:1", rule)).toEqual({ allowed: true });
    clock.set("2026-10-01T10:00:10.000Z");
    expect(limiter.consume("login:ip:1", rule)).toEqual({ allowed: true });
    expect(limiter.consume("login:ip:1", rule)).toEqual({ allowed: true });
    expect(limiter.consume("login:ip:1", rule)).toEqual({ allowed: false, retryAfterSec: 50 });
  });

  it("окно скользящее: старые попытки перестают считаться", () => {
    const clock = fixedClock("2026-10-01T10:00:00.000Z");
    const limiter = new RateLimiter(clock);
    for (let i = 0; i < 3; i++) limiter.consume("k", rule);

    clock.set("2026-10-01T10:01:00.001Z");
    expect(limiter.consume("k", rule)).toEqual({ allowed: true });
  });

  it("ключи независимы", () => {
    const limiter = new RateLimiter(fixedClock("2026-10-01T10:00:00.000Z"));
    for (let i = 0; i < 3; i++) limiter.consume("a", rule);

    expect(limiter.consume("a", rule).allowed).toBe(false);
    expect(limiter.consume("b", rule).allowed).toBe(true);
  });

  it("429 отдаётся с заголовком Retry-After и временем в теле", () => {
    const { status, body, headers } = toHttpError(new TooManyRequestsError(90));

    expect(status).toBe(429);
    expect(headers).toEqual({ "Retry-After": "90" });
    expect(body.error).toMatchObject({ code: "TOO_MANY_REQUESTS", retryAfterSec: 90 });
    expect(body.error.message).toBe("Слишком много попыток. Попробуйте через 2 мин.");
  });
});
