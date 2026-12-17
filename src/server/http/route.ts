import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ForbiddenError, ValidationError, toHttpError } from "@/server/errors";
import { isSameOriginRequest } from "@/server/http/origin";

/**
 * Обёртка route handler'а: контроллер возвращает DTO, обёртка отдаёт JSON,
 * а любая ошибка проходит через единый toHttpError (AppError → статус, прочее → 500).
 * Изменяющие запросы с чужого сайта (заголовок Origin) отклоняются до вызова контроллера.
 */
export function route<Context>(
  handler: (request: NextRequest, context: Context) => Promise<unknown>,
) {
  return async (request: NextRequest, context: Context): Promise<Response> => {
    try {
      if (!isSameOriginRequest(request.method, request.headers)) {
        throw new ForbiddenError("Запрос с другого сайта отклонён");
      }
      const result = await handler(request, context);
      return result instanceof Response ? result : NextResponse.json(result);
    } catch (error) {
      const { status, body, headers } = toHttpError(error);
      return NextResponse.json(body, { status, headers });
    }
  };
}

/** Тело запроса как JSON; битый JSON — 400, а не 500. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ValidationError("Тело запроса должно быть JSON");
  }
}
