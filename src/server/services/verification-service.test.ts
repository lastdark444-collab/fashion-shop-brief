import { beforeEach, describe, expect, it } from "vitest";
import { MailDeliveryError, TooManyRequestsError, ValidationError } from "@/server/errors";
import { HmacCodeHasher, generateNumericCode } from "@/server/lib/code-hasher";
import type { EmailVerificationCodeRow } from "@/server/repositories/rows";
import {
  CODE_ATTEMPTS_EXCEEDED_MESSAGE,
  CODE_EXPIRED_MESSAGE,
  CODE_INVALID_MESSAGE,
  wrongCodeMessage,
} from "@/server/services/verification-service";
import { createTestContainer, fixedClock, registerUser } from "@/server/testing/test-utils";
import type { TestContainer } from "@/server/testing/test-utils";

const email = "anna@example.com";
const input = { email, name: "Анна", password: "password123" };
const START = Date.parse("2026-10-01T10:00:00.000Z");

/** Ошибка синхронного вызова (или undefined, если ошибки не было). */
function errorOf(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("VerificationService", () => {
  let clock: ReturnType<typeof fixedClock>;
  let c: TestContainer;

  /** Сдвиг часов от начала теста. */
  const at = (seconds: number) => clock.set(new Date(START + seconds * 1000).toISOString());
  const codeRows = () =>
    c.db
      .prepare<[], EmailVerificationCodeRow>("SELECT * FROM email_verification_codes ORDER BY id")
      .all();
  const verify = (code: string) => c.authService.verifyEmail({ email, code });

  beforeEach(async () => {
    clock = fixedClock(new Date(START).toISOString());
    c = createTestContainer({ clock });
    await c.authService.register(input);
  });

  describe("хранение", () => {
    it("в БД только HMAC кода: сам код не хранится, срок — 10 минут", () => {
      const code = c.mail.lastCodeFor(email);
      const [row] = codeRows();

      expect(row.code_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(row.code_hash).not.toContain(code);
      expect(JSON.stringify(row)).not.toContain(code);
      expect(row.expires_at).toBe("2026-10-01T10:10:00.000Z");
      expect(row.attempts).toBe(0);
      expect(row.consumed_at).toBeNull();
    });

    it("HMAC зависит от секрета и пользователя, сравнение — по хешу", () => {
      const hasher = new HmacCodeHasher("secret-a");
      const hash = hasher.hash(1, "123456");

      expect(hasher.matches(1, "123456", hash)).toBe(true);
      expect(hasher.matches(1, "123457", hash)).toBe(false);
      expect(hasher.matches(2, "123456", hash)).toBe(false);
      expect(new HmacCodeHasher("secret-b").matches(1, "123456", hash)).toBe(false);
      expect(hasher.matches(1, "123456", "битый-хеш")).toBe(false);
    });

    it("generateNumericCode: всегда 6 цифр, с ведущими нулями", () => {
      for (let i = 0; i < 200; i++) expect(generateNumericCode(6)).toMatch(/^\d{6}$/);
    });
  });

  describe("проверка кода", () => {
    it("успех: почта подтверждена, код погашен", () => {
      const user = verify(c.mail.lastCodeFor(email)).user;

      expect(user.email).toBe(email);
      expect(codeRows()[0].consumed_at).toBe("2026-10-01T10:00:00.000Z");
    });

    it("неверный код: ошибка у поля code с числом оставшихся попыток", () => {
      const error = errorOf(() => verify("999999"));

      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).fields).toEqual({ code: [wrongCodeMessage(4)] });
      expect(wrongCodeMessage(4)).toBe("Неверный код. Осталось 4 попытки");
      expect(wrongCodeMessage(1)).toBe("Неверный код. Осталась 1 попытка");
      expect(codeRows()[0].attempts).toBe(1);
    });

    it("после 5 неверных попыток код аннулируется, верный код уже не принимается", () => {
      const code = c.mail.lastCodeFor(email);
      for (let i = 1; i <= 4; i++) {
        expect(() => verify("999999")).toThrow(wrongCodeMessage(5 - i));
      }
      expect(() => verify("999999")).toThrow(CODE_ATTEMPTS_EXCEEDED_MESSAGE);

      expect(codeRows()[0].consumed_at).not.toBeNull();
      expect(() => verify(code)).toThrow(CODE_INVALID_MESSAGE);
    });

    it("код старше 10 минут отклоняется и гасится", () => {
      const code = c.mail.lastCodeFor(email);
      at(10 * 60);

      expect(() => verify(code)).toThrow(CODE_EXPIRED_MESSAGE);
      expect(codeRows()[0].consumed_at).not.toBeNull();
    });

    it("код, введённый за секунду до истечения, принимается", () => {
      const code = c.mail.lastCodeFor(email);
      at(10 * 60 - 1);
      expect(verify(code).user.email).toBe(email);
    });

    it("новый код аннулирует предыдущий", async () => {
      const oldCode = c.mail.lastCodeFor(email);
      at(61);
      await c.verificationService.resend(email);
      const newCode = c.mail.lastCodeFor(email);

      expect(newCode).not.toBe(oldCode);
      expect(codeRows()[0].consumed_at).not.toBeNull();
      expect(() => verify(oldCode)).toThrow(ValidationError);
      expect(verify(newCode).user.email).toBe(email);
    });

    it("незнакомая и уже подтверждённая почта дают одну и ту же ошибку", async () => {
      const unknown = errorOf(() =>
        c.authService.verifyEmail({ email: "nobody@example.com", code: "100001" }),
      );
      await registerUser(c, "boris@example.com");
      const verified = errorOf(() =>
        c.authService.verifyEmail({ email: "boris@example.com", code: "100001" }),
      );

      expect((unknown as Error).message).toBe(CODE_INVALID_MESSAGE);
      expect((verified as Error).message).toBe(CODE_INVALID_MESSAGE);
    });
  });

  describe("повторная отправка", () => {
    it("не чаще раза в 60 секунд: раньше — 429 со временем ожидания", async () => {
      at(30);
      const error = await c.verificationService.resend(email).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(TooManyRequestsError);
      expect((error as TooManyRequestsError).retryAfterSec).toBe(30);
      expect(c.mail.sent).toHaveLength(1);

      at(60);
      await expect(c.verificationService.resend(email)).resolves.toEqual({
        email,
        resendInSec: 60,
      });
      expect(c.mail.sent).toHaveLength(2);
    });

    it("не больше 5 кодов в час на одну почту", async () => {
      // Код №1 выдан при регистрации, ещё 4 — повторной отправкой с шагом 61 секунда
      for (let i = 1; i <= 4; i++) {
        at(61 * i);
        await c.verificationService.resend(email);
      }
      expect(c.mail.sent).toHaveLength(5);

      at(61 * 5);
      const error = await c.verificationService.resend(email).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(TooManyRequestsError);
      // Освободится, когда первый код (выдан в 0 с) выйдет из часового окна
      expect((error as TooManyRequestsError).retryAfterSec).toBe(3600 - 61 * 5);

      at(3600);
      await c.verificationService.resend(email);
      expect(c.mail.sent).toHaveLength(6);
    });

    it("ответ одинаковый для незнакомой и подтверждённой почты, письма не уходят", async () => {
      await registerUser(c, "boris@example.com");
      const sentBefore = c.mail.sent.length;

      await expect(c.verificationService.resend("nobody@example.com")).resolves.toEqual({
        email: "nobody@example.com",
        resendInSec: 60,
      });
      await expect(c.verificationService.resend("boris@example.com")).resolves.toEqual({
        email: "boris@example.com",
        resendInSec: 60,
      });
      expect(c.mail.sent).toHaveLength(sentBefore);
    });

    it("письмо не ушло: понятная ошибка, лимит не расходуется, прежний код действует", async () => {
      const code = c.mail.lastCodeFor(email);
      at(61);
      c.mail.failing = true;

      await expect(c.verificationService.resend(email)).rejects.toBeInstanceOf(MailDeliveryError);
      await expect(c.verificationService.resend(email)).rejects.toThrow(
        "Не удалось отправить письмо, попробуйте позже",
      );
      expect(codeRows()).toHaveLength(1);
      expect(c.verificationService.cooldownSec(1)).toBe(0);
      expect(verify(code).user.email).toBe(email);
    });
  });
});
