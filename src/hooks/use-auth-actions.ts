"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import type { PendingVerificationDto, UserDto } from "@/shared/dto";
import type { LoginInput, RegisterInput, VerifyEmailInput } from "@/shared/schemas/auth";
import { ApiError, api } from "@/lib/api-client";
import { useUiStore } from "@/stores/ui-store";

/**
 * Вход, регистрация, подтверждение почты и выход. Сессия — в httpOnly-cookie, поэтому после
 * её создания обновляем серверные компоненты (router.refresh): шапка получает пользователя,
 * а корзина переключается в режим user и сливается с гостевой.
 * Регистрация и вход с неподтверждённой почтой переводят окно на шаг ввода кода.
 * Ошибки (ApiError) пробрасываются в форму — она показывает их у полей.
 */
export function useAuthActions() {
  const router = useRouter();
  const finishAuth = useUiStore((s) => s.finishAuth);
  const startVerification = useUiStore((s) => s.startVerification);
  const setResendIn = useUiStore((s) => s.setResendIn);

  const signedIn = useCallback(() => {
    router.refresh();
    finishAuth();
  }, [router, finishAuth]);

  const login = useCallback(
    async (input: LoginInput) => {
      try {
        await api<{ user: UserDto }>("/api/auth/login", { method: "POST", body: input });
      } catch (error) {
        const verification = error instanceof ApiError ? error.details.verification : undefined;
        if (verification) {
          startVerification(verification, "login");
          return;
        }
        throw error;
      }
      signedIn();
    },
    [signedIn, startVerification],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const { verification } = await api<{ verification: PendingVerificationDto }>(
        "/api/auth/register",
        { method: "POST", body: input },
      );
      startVerification(verification, "register");
    },
    [startVerification],
  );

  const verifyEmail = useCallback(
    async (input: VerifyEmailInput) => {
      await api<{ user: UserDto }>("/api/auth/verify", { method: "POST", body: input });
      signedIn();
    },
    [signedIn],
  );

  /** Повторная отправка кода. 429 — отсчёт берётся из ответа сервера, ошибка уходит в форму. */
  const resendCode = useCallback(
    async (email: string) => {
      try {
        const { verification } = await api<{ verification: PendingVerificationDto }>(
          "/api/auth/resend",
          { method: "POST", body: { email } },
        );
        setResendIn(verification.resendInSec);
      } catch (error) {
        const retryAfterSec = error instanceof ApiError ? error.details.retryAfterSec : undefined;
        if (retryAfterSec) setResendIn(retryAfterSec);
        throw error;
      }
    },
    [setResendIn],
  );

  const logout = useCallback(async () => {
    await api<{ ok: true }>("/api/auth/logout", { method: "POST" });
    router.refresh();
  }, [router]);

  return { login, register, verifyEmail, resendCode, logout };
}
