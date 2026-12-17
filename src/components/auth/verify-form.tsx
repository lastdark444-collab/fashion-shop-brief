"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { pluralize } from "@/shared/lib/format";
import { EMAIL_CODE } from "@/shared/lib/limits";
import { maskEmail } from "@/shared/lib/mask-email";
import { verifyEmailSchema } from "@/shared/schemas/auth";
import { CodeField } from "@/components/auth/code-field";
import { FormError } from "@/components/auth/form-error";
import { Button } from "@/components/ui/button";
import { useAuthActions } from "@/hooks/use-auth-actions";
import { formatCountdown, useCountdown } from "@/hooks/use-countdown";
import { ApiError, errorMessage } from "@/lib/api-client";
import type { PendingVerification } from "@/stores/ui-store";
import { useUiStore } from "@/stores/ui-store";

const linkClass =
  "min-h-11 text-left text-foreground underline underline-offset-4 hover:decoration-2 disabled:text-muted-foreground disabled:no-underline";

/**
 * Шаг «Подтвердите почту»: 6 ячеек кода, «Подтвердить», повторная отправка с отсчётом
 * и «Изменить почту». Последняя цифра сразу отправляет код на проверку.
 */
export function VerifyForm({ pending }: { pending: PendingVerification }) {
  const { verifyEmail, resendCode } = useAuthActions();
  const cancelVerification = useUiStore((s) => s.cancelVerification);
  const secondsLeft = useCountdown(pending.resendAvailableAt);

  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const submit = async (value: string) => {
    if (submitting) return;
    setFormError(null);
    setNotice(null);

    const parsed = verifyEmailSchema.shape.code.safeParse(value);
    if (!parsed.success) {
      setCodeError(parsed.error.issues[0]?.message ?? null);
      return;
    }

    setCodeError(null);
    setSubmitting(true);
    try {
      await verifyEmail({ email: pending.email, code: parsed.data });
    } catch (error) {
      const fieldError = error instanceof ApiError ? error.fields.code?.[0] : undefined;
      if (fieldError) {
        setCodeError(fieldError);
        setCode("");
      } else {
        setFormError(errorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    setFormError(null);
    setNotice(null);
    setResending(true);
    try {
      await resendCode(pending.email);
      setCode("");
      setCodeError(null);
      setNotice("Мы отправили новый код. Предыдущий больше не действует");
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setResending(false);
    }
  };

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void submit(code);
      }}
      noValidate
      className="flex flex-col gap-5"
    >
      <p className="text-sm text-muted-foreground">
        Мы отправили код на <span className="text-foreground">{maskEmail(pending.email)}</span>. Он
        действует {EMAIL_CODE.ttlMinutes}{" "}
        {pluralize(EMAIL_CODE.ttlMinutes, ["минуту", "минуты", "минут"])}. Если письма нет,
        проверьте папку «Спам».
      </p>

      <CodeField
        value={code}
        onChange={(value) => {
          setCode(value);
          if (codeError) setCodeError(null);
        }}
        onComplete={(value) => void submit(value)}
        error={codeError}
        disabled={submitting}
      />

      <FormError message={formError} />
      <div aria-live="polite" className="empty:hidden">
        {notice && <p className="text-sm">{notice}</p>}
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={submitting}
        aria-busy={submitting}
      >
        {submitting ? "Проверяем…" : "Подтвердить"}
      </Button>

      <div className="flex flex-col items-start text-sm">
        <button
          type="button"
          onClick={() => void resend()}
          disabled={secondsLeft > 0 || resending}
          className={linkClass}
        >
          {secondsLeft > 0
            ? `Отправить код ещё раз через ${formatCountdown(secondsLeft)}`
            : resending
              ? "Отправляем…"
              : "Отправить код ещё раз"}
        </button>
        <button type="button" onClick={cancelVerification} className={linkClass}>
          Изменить почту
        </button>
      </div>
    </form>
  );
}
