"use client";

import { loginSchema } from "@/shared/schemas/auth";
import { FormError } from "@/components/auth/form-error";
import { FormField } from "@/components/common/form-field";
import { Button } from "@/components/ui/button";
import { useAuthActions } from "@/hooks/use-auth-actions";
import { useFormState } from "@/hooks/use-form-state";
import { useUiStore } from "@/stores/ui-store";

export function LoginForm() {
  const { login } = useAuthActions();
  const setAuthStep = useUiStore((s) => s.setAuthStep);
  const { formRef, field, handleSubmit, formError, pending } = useFormState(loginSchema, {
    email: "",
    password: "",
  });

  return (
    <form ref={formRef} onSubmit={handleSubmit(login)} noValidate className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">
        Войдите, чтобы оформить заказ. Товары из корзины сохранятся.
      </p>
      <FormField
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        {...field("email")}
      />
      <FormField
        label="Пароль"
        type="password"
        autoComplete="current-password"
        {...field("password")}
      />
      <FormError message={formError} />
      <Button type="submit" size="lg" className="w-full" disabled={pending} aria-busy={pending}>
        {pending ? "Входим…" : "Войти"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Нет аккаунта?{" "}
        <button
          type="button"
          onClick={() => setAuthStep("register")}
          className="min-h-11 text-foreground underline underline-offset-4 hover:decoration-2"
        >
          Зарегистрироваться
        </button>
      </p>
    </form>
  );
}
