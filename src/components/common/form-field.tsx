"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";

type FieldProps = Omit<ComponentProps<"input">, "id"> & {
  label: string;
  /** Текст ошибки — показывается под полем и связан с ним через aria-describedby */
  error?: string;
  /** Подсказка под полем, когда ошибки нет */
  hint?: string;
};

/** Поле формы: подпись капсом, поле 44 px, ошибка или подсказка под ним. */
export function FormField({ label, error, hint, type, ...inputProps }: FieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div>
      <label htmlFor={id} className="text-xs tracking-caps uppercase">
        {label}
      </label>
      <div className="relative mt-2">
        <Input
          id={id}
          type={isPassword && visible ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={isPassword ? "pr-12" : undefined}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
            aria-pressed={visible}
            className="absolute top-0 right-0 flex size-11 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            {visible ? (
              <EyeOff aria-hidden className="size-4" strokeWidth={1.5} />
            ) : (
              <Eye aria-hidden className="size-4" strokeWidth={1.5} />
            )}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
