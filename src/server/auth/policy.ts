import type { UserDto } from "@/shared/dto";
import { ForbiddenError } from "@/server/errors";

export type AdminUser = UserDto & { role: "admin" };

export const ADMIN_ONLY_MESSAGE = "Доступ только для администратора";

/**
 * Проверка роли в сервисах (третий рубеж после layout и route handler). Роль берётся из БД
 * по сессии (getCurrentUser), а не от клиента. Гость и покупатель получают 403.
 */
export function assertAdmin(actor: UserDto | null | undefined): asserts actor is AdminUser {
  if (!isAdmin(actor)) throw new ForbiddenError(ADMIN_ONLY_MESSAGE);
}

export function isAdmin(user: UserDto | null | undefined): user is AdminUser {
  return user?.role === "admin";
}
