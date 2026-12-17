import { z } from "zod";
import { ValidationError } from "@/server/errors";

/** Разбор входных данных на границе API: при ошибке бросает ValidationError с ошибками по полям. */
export function parseInput<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;

  const { formErrors, fieldErrors } = z.flattenError(result.error);
  const fields: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) fields[key] = messages;
  }
  throw new ValidationError(formErrors[0] ?? "Проверьте введённые данные", fields);
}
