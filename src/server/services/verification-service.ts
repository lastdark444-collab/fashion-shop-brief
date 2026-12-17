import type { PendingVerificationDto } from "@/shared/dto";
import { pluralize } from "@/shared/lib/format";
import { EMAIL_CODE } from "@/shared/lib/limits";
import type { TransactionRunner } from "@/server/db/transaction";
import {
  MailDeliveryError,
  TooManyRequestsError,
  ValidationError,
  formatWait,
} from "@/server/errors";
import type { Clock } from "@/server/lib/clock";
import type { CodeHasher } from "@/server/lib/code-hasher";
import type { MailSender } from "@/server/mail/mail-sender";
import { verificationCodeEmail } from "@/server/mail/templates/verification-code";
import type { UserRepository, VerificationCodeRepository } from "@/server/repositories/interfaces";
import type { UserRow } from "@/server/repositories/rows";

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;

export type VerificationRules = Pick<
  typeof EMAIL_CODE,
  "ttlMinutes" | "maxAttempts" | "resendIntervalSec" | "maxPerHour"
>;

export const CODE_INVALID_MESSAGE = "Код недействителен. Запросите новый";
export const CODE_EXPIRED_MESSAGE = "Срок действия кода истёк. Запросите новый";
export const CODE_ATTEMPTS_EXCEEDED_MESSAGE = "Слишком много неверных попыток. Запросите новый код";

/** «Неверный код. Осталось 4 попытки», «…Осталась 1 попытка». */
export function wrongCodeMessage(attemptsLeft: number): string {
  const verb = pluralize(attemptsLeft, ["Осталась", "Осталось", "Осталось"]);
  const noun = pluralize(attemptsLeft, ["попытка", "попытки", "попыток"]);
  return `Неверный код. ${verb} ${attemptsLeft} ${noun}`;
}

/** Ошибка у поля кода: форма показывает её под ячейками. */
const codeError = (message: string) => new ValidationError(message, { code: [message] });

/**
 * Подтверждение почты кодом (ТЗ 4.6): выдача, повторная отправка с лимитами и проверка.
 * Код живёт `ttlMinutes`, одноразовый, не больше `maxAttempts` неверных попыток;
 * новый код — не чаще раза в `resendIntervalSec` и не больше `maxPerHour` в час.
 * Новый код гасит предыдущие. В БД — только HMAC кода.
 */
export class VerificationService {
  constructor(
    private readonly users: UserRepository,
    private readonly codes: VerificationCodeRepository,
    private readonly mail: MailSender,
    private readonly hasher: CodeHasher,
    private readonly clock: Clock,
    private readonly tx: TransactionRunner,
    private readonly generateCode: () => string,
    private readonly rules: VerificationRules = EMAIL_CODE,
  ) {}

  /** Через сколько секунд пользователю можно отправить новый код (0 — уже можно). */
  cooldownSec(userId: number): number {
    const now = this.clock.now().getTime();
    // Новые первыми: [0] — последний код, [maxPerHour - 1] — тот, что первым выйдет из часового окна
    const issued = this.codes
      .listIssuedSince(userId, new Date(now - HOUR_MS).toISOString())
      .map((iso) => Date.parse(iso));

    let waitMs = 0;
    if (issued.length > 0) {
      waitMs = issued[0] + this.rules.resendIntervalSec * SECOND_MS - now;
    }
    if (issued.length >= this.rules.maxPerHour) {
      waitMs = Math.max(waitMs, issued[this.rules.maxPerHour - 1] + HOUR_MS - now);
    }
    return Math.max(0, Math.ceil(waitMs / SECOND_MS));
  }

  /**
   * Для регистрации и входа: отправляет новый код, если позволяют лимиты.
   * Если код отправлялся недавно, он ещё действует — новый не шлём, а сообщаем, сколько ждать.
   */
  async sendIfAllowed(user: UserRow): Promise<PendingVerificationDto> {
    const wait = this.cooldownSec(user.id);
    if (wait > 0) return { email: user.email, resendInSec: wait };
    await this.issue(user);
    return { email: user.email, resendInSec: this.rules.resendIntervalSec };
  }

  /**
   * Кнопка «Отправить код ещё раз». Для незнакомой или уже подтверждённой почты ничего не отправляет,
   * но отвечает так же, как при успехе: ответ не раскрывает, зарегистрирован ли адрес.
   */
  async resend(email: string): Promise<PendingVerificationDto> {
    const user = this.users.findByEmail(email);
    if (user && !user.email_verified_at) {
      const wait = this.cooldownSec(user.id);
      if (wait > 0) {
        throw new TooManyRequestsError(wait, `Новый код можно запросить через ${formatWait(wait)}`);
      }
      await this.issue(user);
    }
    return { email, resendInSec: this.rules.resendIntervalSec };
  }

  /**
   * Проверяет код. Успех: код погашен, почта подтверждена (в одной транзакции), возвращается
   * обновлённый пользователь — для него открывается сессия. Ошибки — у поля `code`.
   */
  verify(email: string, code: string): UserRow {
    const user = this.users.findByEmail(email);
    // Незнакомая и уже подтверждённая почта — одна ошибка: проверка кода не раскрывает аккаунты
    if (!user || user.email_verified_at) throw codeError(CODE_INVALID_MESSAGE);

    const active = this.codes.findLatestActive(user.id);
    if (!active) throw codeError(CODE_INVALID_MESSAGE);

    const nowIso = this.clock.now().toISOString();
    if (active.expires_at <= nowIso) {
      this.codes.consume(active.id, nowIso);
      throw codeError(CODE_EXPIRED_MESSAGE);
    }
    if (active.attempts >= this.rules.maxAttempts) {
      this.codes.consume(active.id, nowIso);
      throw codeError(CODE_ATTEMPTS_EXCEEDED_MESSAGE);
    }

    if (!this.hasher.matches(user.id, code, active.code_hash)) {
      const attemptsLeft = this.rules.maxAttempts - this.codes.incrementAttempts(active.id);
      if (attemptsLeft <= 0) {
        this.codes.consume(active.id, nowIso);
        throw codeError(CODE_ATTEMPTS_EXCEEDED_MESSAGE);
      }
      throw codeError(wrongCodeMessage(attemptsLeft));
    }

    return this.tx.run(() => {
      this.codes.consume(active.id, nowIso);
      this.users.markEmailVerified(user.id, nowIso);
      const verified = this.users.findById(user.id);
      if (!verified) throw new Error(`Пользователь ${user.id} исчез при подтверждении почты`);
      return verified;
    });
  }

  /**
   * Новый код: сначала письмо, потом запись в БД. Если почтовый сервер письмо не принял,
   * в БД ничего не меняется — предыдущий код действует, лимит отправок не расходуется.
   */
  private async issue(user: UserRow): Promise<void> {
    const code = this.generateCode();
    const message = verificationCodeEmail({
      to: user.email,
      code,
      ttlMinutes: this.rules.ttlMinutes,
    });

    try {
      await this.mail.send(message);
    } catch (error) {
      // Только текст ошибки транспорта: письмо с кодом в лог не попадает
      console.error(
        "Письмо с кодом не отправлено:",
        error instanceof Error ? error.message : error,
      );
      throw new MailDeliveryError();
    }

    const now = this.clock.now();
    this.tx.run(() => {
      this.codes.consumeAllActive(user.id, now.toISOString());
      this.codes.create({
        userId: user.id,
        codeHash: this.hasher.hash(user.id, code),
        expiresAt: new Date(now.getTime() + this.rules.ttlMinutes * MINUTE_MS).toISOString(),
        createdAt: now.toISOString(),
      });
    });
  }
}
