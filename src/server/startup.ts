import { ConfigError, loadServerConfig, resolveCodeSecret } from "@/server/config";
import { createMailSender } from "@/server/mail/create-mail-sender";

/**
 * Проверка окружения при старте сервера (вызывается из src/instrumentation.ts).
 * Production без SMTP или без EMAIL_CODE_SECRET не запускается: регистрация без писем не работает.
 * В разработке без SMTP — подсказка, где искать письма с кодами.
 */
export function checkRuntimeConfig(): void {
  const config = loadServerConfig();

  try {
    createMailSender(config);
    resolveCodeSecret(config);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    console.error(`\n✖ Сервер SEAM не запущен. ${error.message}\n`);
    process.exit(1);
  }

  if (config.NODE_ENV !== "production" && !config.SMTP_HOST) {
    console.info("✉ SMTP не настроен: письма с кодами подтверждения печатаются в этой консоли.");
  }
}
