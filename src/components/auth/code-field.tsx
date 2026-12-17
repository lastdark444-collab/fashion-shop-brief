"use client";

import { REGEXP_ONLY_DIGITS } from "input-otp";
import { useId } from "react";
import { EMAIL_CODE } from "@/shared/lib/limits";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { cn } from "@/lib/utils";

interface CodeFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Введена последняя цифра — можно сразу проверять. */
  onComplete?: (value: string) => void;
  /** Текст ошибки под ячейками; объявляется экранным диктором. */
  error?: string | null;
  disabled?: boolean;
}

/**
 * Поле кода из письма: 6 ячеек, только цифры, цифровая клавиатура на телефоне,
 * вставка из буфера и autocomplete="one-time-code". Получает фокус при появлении.
 */
export function CodeField({ value, onChange, onComplete, error, disabled }: CodeFieldProps) {
  const id = useId();

  return (
    <div>
      <label htmlFor={id} className="text-xs tracking-caps uppercase">
        Код из письма
      </label>
      <InputOTP
        id={id}
        maxLength={EMAIL_CODE.length}
        pattern={REGEXP_ONLY_DIGITS}
        // Код из письма часто копируют с пробелом или дефисом («482 916») — оставляем только цифры
        pasteTransformer={(text) => text.replace(/\D/g, "")}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        value={value}
        onChange={onChange}
        onComplete={onComplete}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        containerClassName="mt-2"
      >
        <InputOTPGroup>
          {Array.from({ length: EMAIL_CODE.length }, (_, index) => (
            <InputOTPSlot key={index} index={index} className={cn(error && "border-destructive")} />
          ))}
        </InputOTPGroup>
      </InputOTP>
      <div aria-live="assertive" className="empty:hidden">
        {error && (
          <p id={`${id}-error`} className="mt-1.5 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
