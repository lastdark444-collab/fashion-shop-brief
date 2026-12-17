import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { brand } from "@/config/brand";
import type { UserDto } from "@/shared/dto";
import { assertAdmin, isAdmin } from "@/server/auth/policy";
import type { AdminUser } from "@/server/auth/policy";
import { getCurrentUser, requireCurrentUser } from "@/server/http/session";

/** Route handler: вошедший пользователь или 401. */
export async function requireUser(): Promise<UserDto> {
  return requireCurrentUser();
}

/** Route handler /api/admin/*: администратор или 403 (и для гостя, и для покупателя). */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await getCurrentUser();
  assertAdmin(user);
  return user;
}

/**
 * Заголовок вкладки админки только для администратора: остальным на 404 не должно быть видно,
 * какая страница там была (Next.js собирает metadata страницы и при notFound() в layout).
 */
export function adminMetadata(title: string): () => Promise<Metadata> {
  return async () =>
    isAdmin(await getCurrentUser())
      ? { title }
      : { title: { absolute: `Страница не найдена — ${brand.name}` } };
}

/** Layout и страницы /admin/*: не-администратор видит обычную 404 — админка не выдаёт себя. */
export async function getAdminOrNotFound(): Promise<AdminUser> {
  const user = await getCurrentUser();
  if (!isAdmin(user)) notFound();
  return user;
}
