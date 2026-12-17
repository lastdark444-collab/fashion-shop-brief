import { createTransport } from "nodemailer";
import type { Transporter } from "nodemailer";
import type { MailMessage, MailSender } from "@/server/mail/mail-sender";

export interface SmtpSettings {
  host: string;
  port: number;
  /** true — TLS с самого начала (обычно порт 465); false — STARTTLS (587) или без шифрования. */
  secure: boolean;
  user?: string;
  pass?: string;
  /** Отправитель, например «SEAM <no-reply@seam.ru>». */
  from: string;
}

/** Письма через SMTP-сервер (Nodemailer). Настраивается переменными SMTP_* и MAIL_FROM. */
export class SmtpMailSender implements MailSender {
  private readonly transport: Transporter;

  constructor(private readonly settings: SmtpSettings) {
    this.transport = createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth: settings.user ? { user: settings.user, pass: settings.pass } : undefined,
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({ from: this.settings.from, ...message });
  }
}
