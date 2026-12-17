import type { ApiErrorDetails, ApiErrorDto, PendingVerificationDto } from "@/shared/dto";

export type FieldErrors = Record<string, string[]>;

/**
 * Базовая ошибка приложения. Сервисы бросают наследников, обработчик переводит их в HTTP.
 * fields — ошибки у конкретных полей формы (показываются рядом с полем),
 * details — данные для следующего шага клиента (например, куда отправлен код).
 */
export abstract class AppError extends Error {
  abstract readonly code: string;
  abstract readonly status: number;

  constructor(
    message: string,
    readonly fields: FieldErrors = {},
    readonly details: ApiErrorDetails = {},
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  readonly code = "VALIDATION_ERROR";
  readonly status = 400;

  constructor(message = "Проверьте введённые данные", fields: FieldErrors = {}) {
    super(message, fields);
  }
}

export class UnauthorizedError extends AppError {
  readonly code = "UNAUTHORIZED";
  readonly status = 401;

  constructor(message = "Нужно войти в аккаунт") {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  readonly code = "FORBIDDEN";
  readonly status = 403;

  constructor(message = "Недостаточно прав") {
    super(message);
  }
}

/** Верные почта и пароль, но почта не подтверждена: клиент переходит на шаг ввода кода. */
export class EmailNotVerifiedError extends AppError {
  readonly code = "EMAIL_NOT_VERIFIED";
  readonly status = 403;

  constructor(verification: PendingVerificationDto) {
    super("Подтвердите почту: введите код из письма", {}, { verification });
  }
}

export class NotFoundError extends AppError {
  readonly code = "NOT_FOUND";
  readonly status = 404;

  constructor(message = "Не найдено") {
    super(message);
  }
}

export class ConflictError extends AppError {
  readonly code = "CONFLICT";
  readonly status = 409;
}

export class TooManyRequestsError extends AppError {
  readonly code = "TOO_MANY_REQUESTS";
  readonly status = 429;

  constructor(
    readonly retryAfterSec: number,
    message = `Слишком много попыток. Попробуйте через ${formatWait(retryAfterSec)}`,
  ) {
    super(message, {}, { retryAfterSec });
  }
}

/** Почтовый сервер не принял письмо. Попытка не расходует лимит отправки кодов. */
export class MailDeliveryError extends AppError {
  readonly code = "MAIL_DELIVERY_FAILED";
  readonly status = 503;

  constructor() {
    super("Не удалось отправить письмо, попробуйте позже");
  }
}

/** 42 → «42 сек.», 125 → «3 мин.» (с округлением вверх, чтобы не обещать раньше срока). */
export function formatWait(seconds: number): string {
  return seconds < 60 ? `${seconds} сек.` : `${Math.ceil(seconds / 60)} мин.`;
}

export interface HttpErrorResult {
  status: number;
  body: ApiErrorDto;
  headers?: Record<string, string>;
}

/** Единый перевод любой ошибки в ответ API. Неизвестные ошибки не раскрывают детали клиенту. */
export function toHttpError(error: unknown): HttpErrorResult {
  if (error instanceof AppError) {
    const fields = Object.keys(error.fields).length > 0 ? error.fields : undefined;
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(fields ? { fields } : {}),
          ...error.details,
        },
      },
      headers:
        error instanceof TooManyRequestsError
          ? { "Retry-After": String(error.retryAfterSec) }
          : undefined,
    };
  }

  console.error(error);
  return {
    status: 500,
    body: { error: { code: "INTERNAL_ERROR", message: "Что-то пошло не так. Попробуйте ещё раз" } },
  };
}
