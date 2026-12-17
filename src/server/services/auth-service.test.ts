import { beforeEach, describe, expect, it } from "vitest";
import {
  ConflictError,
  EmailNotVerifiedError,
  UnauthorizedError,
  ValidationError,
} from "@/server/errors";
import type { UserRow } from "@/server/repositories/rows";
import { EMAIL_TAKEN_MESSAGE, INVALID_CREDENTIALS_MESSAGE } from "@/server/services/auth-service";
import { CODE_INVALID_MESSAGE } from "@/server/services/verification-service";
import { createTestContainer, fixedClock, registerUser } from "@/server/testing/test-utils";
import type { TestContainer } from "@/server/testing/test-utils";

const input = { email: "anna@example.com", name: "Анна", password: "password123" };

describe("AuthService", () => {
  let clock: ReturnType<typeof fixedClock>;
  let c: TestContainer;

  const userRow = (email = input.email) =>
    c.db.prepare<[string], UserRow>("SELECT * FROM users WHERE email = ?").get(email);

  beforeEach(() => {
    clock = fixedClock("2026-10-01T10:00:00.000Z");
    c = createTestContainer({ clock });
  });

  describe("register", () => {
    it("создаёт пользователя без подтверждения, хранит только хеш пароля и сессию не открывает", async () => {
      const result = await c.authService.register(input);

      expect(result).toEqual({ email: input.email, resendInSec: 60 });
      const row = userRow();
      expect(row?.email_verified_at).toBeNull();
      expect(row?.role).toBe("customer");
      expect(row?.password_hash).toBe("hashed:password123");
      expect(c.db.prepare("SELECT COUNT(*) AS n FROM sessions").get()).toEqual({ n: 0 });
    });

    it("отправляет письмо с 6-значным кодом по шаблону ТЗ, без ссылок", async () => {
      await c.authService.register(input);

      expect(c.mail.sent).toHaveLength(1);
      const [message] = c.mail.sent;
      expect(message.to).toBe(input.email);
      expect(message.subject).toBe("Код подтверждения SEAM");
      expect(message.text).toMatch(/^Ваш код: \d{6}\nОн действует 10 минут\./);
      expect(message.text).toContain("Если вы не регистрировались на SEAM");
      expect(message.html).toContain(c.mail.lastCodeFor(input.email));
      expect(message.html).not.toMatch(/<a\s|https?:\/\//);
    });

    it("отклоняет подтверждённую почту с ошибкой у поля email", async () => {
      await registerUser(c);
      const error = await c.authService.register(input).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictError);
      expect((error as ConflictError).status).toBe(409);
      expect((error as ConflictError).fields).toEqual({ email: [EMAIL_TAKEN_MESSAGE] });
    });

    it("на неподтверждённую почту обновляет имя и пароль, не создавая второго пользователя", async () => {
      await c.authService.register(input);
      clock.set("2026-10-01T10:01:01.000Z");
      await c.authService.register({ ...input, name: "Аня", password: "new-password" });

      expect(c.db.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({ n: 1 });
      expect(userRow()?.name).toBe("Аня");
      expect(userRow()?.password_hash).toBe("hashed:new-password");
      expect(c.mail.sent).toHaveLength(2);
    });

    it("повторная регистрация раньше 60 секунд не шлёт новый код, а говорит, сколько ждать", async () => {
      await c.authService.register(input);
      clock.set("2026-10-01T10:00:20.000Z");
      const result = await c.authService.register(input);

      expect(result.resendInSec).toBe(40);
      expect(c.mail.sent).toHaveLength(1);
    });
  });

  describe("verifyEmail", () => {
    it("верный код подтверждает почту и открывает сессию", async () => {
      await c.authService.register(input);
      const { user, session } = c.authService.verifyEmail({
        email: input.email,
        code: c.mail.lastCodeFor(input.email),
      });

      expect(user).toEqual({ id: 1, email: input.email, name: input.name, role: "customer" });
      expect(userRow()?.email_verified_at).toBe("2026-10-01T10:00:00.000Z");
      expect(session.token).toMatch(/^[\w-]{43}$/);
      expect(session.expiresAt.toISOString()).toBe("2026-10-31T10:00:00.000Z");
      expect(c.authService.getUserBySession(session.token)).toEqual(user);
    });

    it("код одноразовый", async () => {
      await c.authService.register(input);
      const code = c.mail.lastCodeFor(input.email);
      c.authService.verifyEmail({ email: input.email, code });

      expect(() => c.authService.verifyEmail({ email: input.email, code })).toThrow(
        CODE_INVALID_MESSAGE,
      );
    });

    it("не отдаёт password_hash и служебные поля наружу", async () => {
      const user = await registerUser(c);
      expect(Object.keys(user).sort()).toEqual(["email", "id", "name", "role"]);
    });
  });

  describe("login", () => {
    it("входит с верным паролем и подтверждённой почтой", async () => {
      await registerUser(c);
      const result = await c.authService.login({ email: input.email, password: input.password });

      expect(result.user.email).toBe(input.email);
      expect(c.authService.getUserBySession(result.session.token)?.id).toBe(1);
    });

    it("одинаковая ошибка для неверного пароля и несуществующей почты", async () => {
      await registerUser(c);
      const wrongPassword = c.authService.login({ email: input.email, password: "wrong-password" });
      const unknownEmail = c.authService.login({
        email: "nobody@example.com",
        password: "whatever1",
      });

      await expect(wrongPassword).rejects.toThrow(INVALID_CREDENTIALS_MESSAGE);
      await expect(unknownEmail).rejects.toThrow(INVALID_CREDENTIALS_MESSAGE);
      await expect(unknownEmail).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it("неподтверждённая почта: 403 EMAIL_NOT_VERIFIED, новый код и шаг подтверждения", async () => {
      await c.authService.register(input);
      clock.set("2026-10-01T10:05:00.000Z");
      const error = await c.authService.login(input).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(EmailNotVerifiedError);
      expect((error as EmailNotVerifiedError).status).toBe(403);
      expect((error as EmailNotVerifiedError).details.verification).toEqual({
        email: input.email,
        resendInSec: 60,
      });
      expect(c.mail.sent).toHaveLength(2);
      expect(c.db.prepare("SELECT COUNT(*) AS n FROM sessions").get()).toEqual({ n: 0 });

      // Новый код работает, после него вход открывает сессию
      c.authService.verifyEmail({ email: input.email, code: c.mail.lastCodeFor(input.email) });
      await expect(c.authService.login(input)).resolves.toHaveProperty("session");
    });

    it("неподтверждённая почта: новый код не чаще лимита — код недавний, письмо не дублируется", async () => {
      await c.authService.register(input);
      clock.set("2026-10-01T10:00:15.000Z");
      const error = await c.authService.login(input).catch((e: unknown) => e);

      expect((error as EmailNotVerifiedError).details.verification?.resendInSec).toBe(45);
      expect(c.mail.sent).toHaveLength(1);
    });

    it("неподтверждённая почта с неверным паролем — общая ошибка, код не отправляется", async () => {
      await c.authService.register(input);
      await expect(
        c.authService.login({ email: input.email, password: "wrong-password" }),
      ).rejects.toThrow(INVALID_CREDENTIALS_MESSAGE);
      expect(c.mail.sent).toHaveLength(1);
    });
  });

  describe("сессии", () => {
    it("истёкшая сессия не даёт пользователя", async () => {
      await registerUser(c);
      const { session } = await c.authService.login(input);
      clock.set("2026-11-01T10:00:00.000Z");
      expect(c.authService.getUserBySession(session.token)).toBeNull();
    });

    it("logout удаляет сессию", async () => {
      await registerUser(c);
      const { session } = await c.authService.login(input);
      c.authService.logout(session.token);
      expect(c.authService.getUserBySession(session.token)).toBeNull();
    });

    it("без токена пользователя нет, requireUser бросает 401", () => {
      expect(c.authService.getUserBySession(undefined)).toBeNull();
      expect(() => c.authService.requireUser("unknown")).toThrow(UnauthorizedError);
    });

    it("при новом входе чистит истёкшие сессии", async () => {
      await registerUser(c);
      const { session } = await c.authService.login(input);
      clock.set("2026-12-01T10:00:00.000Z");
      await c.authService.login(input);

      const tokens = c.db.prepare<[], { id: string }>("SELECT id FROM sessions").all();
      expect(tokens.map((t) => t.id)).not.toContain(session.token);
      expect(tokens).toHaveLength(1);
    });
  });

  it("неверный код не открывает сессию: ошибка у поля code", async () => {
    await c.authService.register(input);
    const error = (() => {
      try {
        return c.authService.verifyEmail({ email: input.email, code: "000000" });
      } catch (e) {
        return e;
      }
    })();

    expect(error).toBeInstanceOf(ValidationError);
    expect(Object.keys((error as ValidationError).fields)).toEqual(["code"]);
    expect(c.db.prepare("SELECT COUNT(*) AS n FROM sessions").get()).toEqual({ n: 0 });
  });
});
