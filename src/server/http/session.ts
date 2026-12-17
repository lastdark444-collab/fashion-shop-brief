import { cookies } from "next/headers";
import type { UserDto } from "@/shared/dto";
import { getContainer } from "@/server/container";

/** httpOnly-cookie с токеном сессии. */
export const SESSION_COOKIE = "seam_session";

export async function getSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/** Текущий пользователь по cookie или null (гость, истёкшая сессия). */
export async function getCurrentUser(): Promise<UserDto | null> {
  return getContainer().authService.getUserBySession(await getSessionToken());
}

/** То же, но гость получает 401 (UnauthorizedError). */
export async function requireCurrentUser(): Promise<UserDto> {
  return getContainer().authService.requireUser(await getSessionToken());
}

/**
 * Сессия: случайный токен в httpOnly-cookie (JS страницы его не видит), sameSite=lax,
 * срок жизни как у записи в sessions, secure — в production.
 */
export async function setSessionCookie(session: { token: string; expiresAt: Date }) {
  (await cookies()).set(SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expiresAt,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/" });
}
