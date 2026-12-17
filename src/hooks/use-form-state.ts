"use client";

import { useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import type { z } from "zod";
import { ApiError, errorMessage } from "@/lib/api-client";

type Values<K extends string> = Record<K, string>;
type Errors<K extends string> = Partial<Record<K, string>>;

/**
 * Состояние простой формы: та же Zod-схема, что на сервере, проверяет данные до отправки;
 * ошибки сервера с полями (ApiError.fields) встают у тех же полей, остальные — над кнопкой.
 * После неудачной отправки фокус переходит на первое поле с ошибкой.
 */
export function useFormState<K extends string, S extends z.ZodType>(schema: S, initial: Values<K>) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors<K>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const focusFirstError = () =>
    requestAnimationFrame(() =>
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
    );

  const toFieldErrors = (fields: Record<string, string[] | undefined>): Errors<K> => {
    const result: Errors<K> = {};
    for (const key of Object.keys(initial) as K[]) {
      const message = fields[key]?.[0];
      if (message) result[key] = message;
    }
    return result;
  };

  const handleSubmit =
    (submit: (data: z.output<S>) => Promise<void>) => async (event: FormEvent) => {
      event.preventDefault();
      if (pending) return;
      setFormError(null);

      const parsed = schema.safeParse(values);
      if (!parsed.success) {
        const fields: Record<string, string[]> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? "");
          (fields[key] ??= []).push(issue.message);
        }
        setErrors(toFieldErrors(fields));
        focusFirstError();
        return;
      }

      setErrors({});
      setPending(true);
      try {
        await submit(parsed.data);
      } catch (error) {
        const fieldErrors = error instanceof ApiError ? toFieldErrors(error.fields) : {};
        if (Object.keys(fieldErrors).length > 0) {
          setErrors(fieldErrors);
          focusFirstError();
        } else {
          setFormError(errorMessage(error));
        }
      } finally {
        setPending(false);
      }
    };

  /** Пропсы поля: значение, onChange (стирает ошибку поля), aria-invalid и текст ошибки. */
  const field = (name: K) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setValues((prev) => ({ ...prev, [name]: event.target.value }));
      if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
      if (formError) setFormError(null);
    },
  });

  /** Значение поля из кода (например, адрес, собранный из названия). */
  const setValue = (name: K, value: string) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  return { formRef, field, handleSubmit, formError, pending, setValue };
}
