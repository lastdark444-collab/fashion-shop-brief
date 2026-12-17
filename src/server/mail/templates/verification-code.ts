import { pluralize } from "@/shared/lib/format";
import { brand } from "@/config/brand";
import type { MailMessage } from "@/server/mail/mail-sender";

/**
 * Письмо с кодом подтверждения (ТЗ 4.6): простой текст и минималистичный HTML
 * (чёрный на белом, код крупно). Ссылок в письме нет. Код — только цифры, экранировать нечего.
 */
export function verificationCodeEmail(params: {
  to: string;
  code: string;
  ttlMinutes: number;
}): MailMessage {
  const { to, code, ttlMinutes } = params;
  const subject = `Код подтверждения ${brand.name}`;
  const validity = `Он действует ${ttlMinutes} ${pluralize(ttlMinutes, ["минуту", "минуты", "минут"])}.`;
  const ignore = `Если вы не регистрировались на ${brand.name}, просто проигнорируйте это письмо.`;

  const text = [`Ваш код: ${code}`, validity, "", ignore].join("\n");

  const html = `<!doctype html>
<html lang="ru">
  <body style="margin:0;padding:0;background:#ffffff;color:#111111;font-family:Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;">
      <tr>
        <td align="center" style="padding:48px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
            <tr>
              <td style="font-size:13px;letter-spacing:0.34em;text-transform:uppercase;padding-bottom:40px;">${brand.name}</td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.5;padding-bottom:16px;">Ваш код подтверждения:</td>
            </tr>
            <tr>
              <td style="font-size:40px;font-weight:600;letter-spacing:0.25em;padding-bottom:16px;">${code}</td>
            </tr>
            <tr>
              <td style="font-size:15px;line-height:1.5;padding-bottom:32px;">${validity}</td>
            </tr>
            <tr>
              <td style="font-size:13px;line-height:1.5;color:#6b6b6b;border-top:1px solid #e5e5e5;padding-top:16px;">${ignore}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { to, subject, text, html };
}
