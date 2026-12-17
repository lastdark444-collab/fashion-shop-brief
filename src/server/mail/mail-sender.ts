export interface MailMessage {
  to: string;
  subject: string;
  /** Простой текст — для почтовых программ без HTML. */
  text: string;
  html: string;
}

/** Отправка писем. Сервисы знают только этот интерфейс; в тестах подменяется фейком. */
export interface MailSender {
  /** Бросает ошибку, если письмо не принято почтовым сервером. */
  send(message: MailMessage): Promise<void>;
}
