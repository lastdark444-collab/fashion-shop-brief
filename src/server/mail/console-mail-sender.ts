import type { MailMessage, MailSender } from "@/server/mail/mail-sender";

/**
 * Только для разработки: письмо печатается в консоль сервера (терминал `npm run dev`).
 * В production не используется — createMailSender этого не допускает.
 */
export class ConsoleMailSender implements MailSender {
  async send(message: MailMessage): Promise<void> {
    console.info(
      [
        "",
        "──── Письмо (ConsoleMailSender, SMTP не настроен) ────",
        `Кому: ${message.to}`,
        `Тема: ${message.subject}`,
        "",
        message.text,
        "──────────────────────────────────────────────────────",
        "",
      ].join("\n"),
    );
  }
}
