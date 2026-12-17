import { ConfigError } from "@/server/config";
import type { ServerConfig } from "@/server/config";
import { ConsoleMailSender } from "@/server/mail/console-mail-sender";
import type { MailSender } from "@/server/mail/mail-sender";
import { SmtpMailSender } from "@/server/mail/smtp-mail-sender";

/**
 * Реализация почты по окружению:
 * - SMTP_HOST задан — SmtpMailSender (нужен и MAIL_FROM);
 * - SMTP не задан, не production — ConsoleMailSender (письмо в консоли сервера);
 * - SMTP не задан в production — ошибка с подсказкой: без почты регистрация не работает.
 */
export function createMailSender(config: ServerConfig): MailSender {
  if (config.SMTP_HOST) {
    if (!config.MAIL_FROM) {
      throw new ConfigError(
        'Задан SMTP_HOST, но не задан MAIL_FROM (например, "SEAM <no-reply@seam.ru>")',
      );
    }
    if (config.SMTP_USER && !config.SMTP_PASS) {
      throw new ConfigError("Задан SMTP_USER, но не задан SMTP_PASS");
    }
    return new SmtpMailSender({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_SECURE,
      user: config.SMTP_USER,
      pass: config.SMTP_PASS,
      from: config.MAIL_FROM,
    });
  }

  if (config.NODE_ENV === "production") {
    throw new ConfigError(
      "Почта не настроена: в production нужны SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS и MAIL_FROM в .env",
    );
  }
  return new ConsoleMailSender();
}
