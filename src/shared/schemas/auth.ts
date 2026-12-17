import { EMAIL_CODE } from "@/shared/lib/limits";
import { z } from "@/shared/schemas/zod";

const email = z
  .string({ error: "Введите email" })
  .trim()
  .toLowerCase()
  .min(1, { error: "Введите email" })
  .pipe(z.email({ error: "Некорректный email" }).max(254, { error: "Слишком длинный email" }));

export const loginSchema = z.object({
  email,
  password: z.string({ error: "Введите пароль" }).min(1, { error: "Введите пароль" }).max(128),
});

export const registerSchema = z.object({
  name: z
    .string({ error: "Введите имя" })
    .trim()
    .min(1, { error: "Введите имя" })
    .max(80, { error: "Не больше 80 символов" }),
  email,
  password: z
    .string({ error: "Введите пароль" })
    .min(8, { error: "Минимум 8 символов" })
    .max(128, { error: "Не больше 128 символов" }),
});

const codePattern = new RegExp(`^\\d{${EMAIL_CODE.length}}$`);

export const verifyEmailSchema = z.object({
  email,
  code: z
    .string({ error: "Введите код из письма" })
    .trim()
    .regex(codePattern, { error: `Введите ${EMAIL_CODE.length} цифр из письма` }),
});

export const resendCodeSchema = z.object({ email });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ResendCodeInput = z.infer<typeof resendCodeSchema>;
