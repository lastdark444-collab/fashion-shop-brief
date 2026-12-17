"use client";

import { X } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { RegisterForm } from "@/components/auth/register-form";
import { VerifyForm } from "@/components/auth/verify-form";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { AuthFormStep } from "@/stores/ui-store";
import { useUiStore } from "@/stores/ui-store";

const tabs: Array<{ value: AuthFormStep; label: string }> = [
  { value: "login", label: "Вход" },
  { value: "register", label: "Регистрация" },
];

const headingClass = "pb-2 text-lg uppercase md:text-xl";

/**
 * Одно окно с шагами «Вход / Регистрация / Код». Десктоп — по центру экрана,
 * телефон — почти на весь экран снизу; форма прокручивается, поэтому клавиатура её не перекрывает.
 * На шаге кода вкладки скрыты, но не размонтированы: «Изменить почту» вернёт заполненную форму.
 */
export function AuthModal() {
  const open = useUiStore((s) => s.modal === "auth");
  const step = useUiStore((s) => s.authStep);
  const pending = useUiStore((s) => s.pendingVerification);
  const setAuthStep = useUiStore((s) => s.setAuthStep);
  const setModalOpen = useUiStore((s) => s.setModalOpen);

  const verifying = step === "verify" && pending !== null;
  const tab: AuthFormStep = verifying ? pending.returnStep : step === "verify" ? "login" : step;

  return (
    <Dialog open={open} onOpenChange={(next) => setModalOpen("auth", next)}>
      <DialogContent className="inset-x-0 top-auto bottom-0 h-auth md:inset-auto md:top-1/2 md:left-1/2 md:h-auto md:max-h-auth md:w-full md:max-w-md md:-translate-x-1/2 md:-translate-y-1/2 data-open:slide-in-from-bottom-10 md:data-open:slide-in-from-bottom-0 md:data-open:zoom-in-95">
        {verifying ? (
          <DialogDescription className="sr-only">
            Введите код из письма, чтобы подтвердить почту и войти
          </DialogDescription>
        ) : (
          <>
            <DialogTitle className="sr-only">Вход и регистрация</DialogTitle>
            <DialogDescription className="sr-only">
              Войдите в аккаунт или создайте новый, чтобы оформить заказ
            </DialogDescription>
          </>
        )}

        <Tabs
          value={tab}
          onValueChange={(value) => setAuthStep(value as AuthFormStep)}
          className="min-h-0 flex-1"
        >
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-4 pt-3 md:px-8 md:pt-5">
            {verifying ? (
              <DialogTitle className={cn("flex min-h-11 items-center", headingClass)}>
                Подтвердите почту
              </DialogTitle>
            ) : (
              <TabsList aria-label="Вход или регистрация">
                {tabs.map((t) => (
                  <TabsTrigger key={t.value} value={t.value} className={headingClass}>
                    {t.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            )}
            {/* Крестик ростом с заглавные буквы вкладок; pb-2 как у вкладок — стоит по центру их текста */}
            <DialogClose className="-mr-2 flex min-h-11 min-w-11 items-center justify-center px-2 pb-2 text-foreground hover:opacity-60">
              <span className="sr-only">Закрыть</span>
              <X aria-hidden className="size-6.5 md:size-7" strokeWidth={1.5} />
            </DialogClose>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-6 pb-safe md:px-8 md:pt-8 md:pb-8">
            {verifying && <VerifyForm key={pending.email} pending={pending} />}
            <div hidden={verifying}>
              {tabs.map((t) => (
                <TabsContent key={t.value} value={t.value}>
                  {t.value === "login" ? <LoginForm /> : <RegisterForm />}
                </TabsContent>
              ))}
            </div>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
