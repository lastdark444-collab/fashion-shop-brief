import { describe, expect, it } from "vitest";
import { ConfigError, loadServerConfig, resolveCodeSecret } from "@/server/config";
import { ConsoleMailSender } from "@/server/mail/console-mail-sender";
import { createMailSender } from "@/server/mail/create-mail-sender";
import { SmtpMailSender } from "@/server/mail/smtp-mail-sender";

const config = (env: Record<string, string>) => loadServerConfig(env);

describe("настройка почты и секрета кодов", () => {
  it("пустые переменные из .env считаются незаданными, у порта и SECURE есть значения по умолчанию", () => {
    const parsed = config({ SMTP_HOST: "", SMTP_PORT: "", SMTP_SECURE: "", MAIL_FROM: " " });

    expect(parsed.SMTP_HOST).toBeUndefined();
    expect(parsed.MAIL_FROM).toBeUndefined();
    expect(parsed.SMTP_PORT).toBe(587);
    expect(parsed.SMTP_SECURE).toBe(false);
    expect(config({ SMTP_SECURE: "true", SMTP_PORT: "465" })).toMatchObject({
      SMTP_SECURE: true,
      SMTP_PORT: 465,
    });
  });

  it("разработка без SMTP — письма в консоль", () => {
    expect(createMailSender(config({ NODE_ENV: "development" }))).toBeInstanceOf(ConsoleMailSender);
  });

  it("production без SMTP — понятная ошибка вместо запуска", () => {
    expect(() => createMailSender(config({ NODE_ENV: "production" }))).toThrow(ConfigError);
    expect(() => createMailSender(config({ NODE_ENV: "production" }))).toThrow(/SMTP_HOST/);
  });

  it("SMTP настроен — SmtpMailSender; без MAIL_FROM или пароля — ошибка", () => {
    const smtp = { SMTP_HOST: "smtp.example.com", SMTP_USER: "user", SMTP_PASS: "pass" };

    expect(createMailSender(config({ ...smtp, MAIL_FROM: "SEAM <a@b.ru>" }))).toBeInstanceOf(
      SmtpMailSender,
    );
    expect(() => createMailSender(config(smtp))).toThrow(/MAIL_FROM/);
    expect(() =>
      createMailSender(
        config({ SMTP_HOST: "smtp.example.com", SMTP_USER: "u", MAIL_FROM: "a@b.ru" }),
      ),
    ).toThrow(/SMTP_PASS/);
  });

  it("EMAIL_CODE_SECRET в production обязателен и не короче 32 символов", () => {
    expect(() => resolveCodeSecret(config({ NODE_ENV: "production" }))).toThrow(ConfigError);
    expect(() =>
      resolveCodeSecret(config({ NODE_ENV: "production", EMAIL_CODE_SECRET: "short" })),
    ).toThrow(ConfigError);

    const secret = "x".repeat(32);
    expect(resolveCodeSecret(config({ NODE_ENV: "production", EMAIL_CODE_SECRET: secret }))).toBe(
      secret,
    );
    expect(resolveCodeSecret(config({ NODE_ENV: "development" }))).toEqual(expect.any(String));
  });
});
