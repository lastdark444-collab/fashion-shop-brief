"use client";

import { registerSchema } from "@/shared/schemas/auth";
import { FormError } from "@/components/auth/form-error";
import { FormField } from "@/components/common/form-field";
import { Button } from "@/components/ui/button";
import { useAuthActions } from "@/hooks/use-auth-actions";
import { useFormState } from "@/hooks/use-form-state";
import { useUiStore } from "@/stores/ui-store";

export function RegisterForm() {
  const { register } = useAuthActions();
  const setAuthStep = useUiStore((s) => s.setAuthStep);
  const { formRef, field, handleSubmit, formError, pending } = useFormState(registerSchema, {
    name: "",
    email: "",
    password: "",
  });

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit(register)}
      noValidate
      className="flex flex-col gap-5"
    >
      <p className="text-sm text-muted-foreground">
        Аккаунт нужен для заказа. Мы отправим на почту код, чтобы подтвердить адрес.
      </p>
      <FormField label="Имя" autoComplete="given-name" {...field("name")} />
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
        autoComplete="new-password"
        hint="Минимум 8 символов"
        {...field("password")}
      />
      <FormError message={formError} />
      <Button type="submit" size="lg" className="w-full" disabled={pending} aria-busy={pending}>
        {pending ? "Отправляем код…" : "Создать аккаунт"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Уже есть аккаунт?{" "}
        <button
          type="button"
          onClick={() => setAuthStep("login")}
          className="min-h-11 text-foreground underline underline-offset-4 hover:decoration-2"
        >
          Войти
        </button>
      </p>
    </form>
  );
}
