import type { ApiErrorDetails, ApiErrorDto } from "@/shared/dto";

/** Ошибка ответа API с понятным пользователю сообщением из сервера. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly fields: Record<string, string[]> = {},
    /** Данные для следующего шага: куда отправлен код, сколько ждать после 429. */
    readonly details: ApiErrorDetails = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const NETWORK_ERROR = "Нет связи с сервером. Проверьте интернет и попробуйте ещё раз";

function isApiErrorDto(value: unknown): value is ApiErrorDto {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof (value as ApiErrorDto).error?.message === "string"
  );
}

/** fetch к своему API: JSON туда и обратно (или multipart через formData), ошибки — ApiError. */
export async function api<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    /** Загрузка файлов: Content-Type с границей частей проставит браузер. */
    formData?: FormData;
  } = {},
): Promise<T> {
  const json = options.body !== undefined;
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: json ? { "Content-Type": "application/json" } : undefined,
      body: options.formData ?? (json ? JSON.stringify(options.body) : undefined),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(NETWORK_ERROR, 0, "NETWORK_ERROR");
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (isApiErrorDto(data)) {
      const { message, code, fields, verification, retryAfterSec } = data.error;
      throw new ApiError(message, response.status, code, fields, { verification, retryAfterSec });
    }
    throw new ApiError("Что-то пошло не так. Попробуйте ещё раз", response.status, "UNKNOWN");
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Что-то пошло не так. Попробуйте ещё раз";
}
