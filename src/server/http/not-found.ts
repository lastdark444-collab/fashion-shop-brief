import { notFound } from "next/navigation";
import { NotFoundError } from "@/server/errors";

/** Для страниц: NotFoundError сервиса превращается в 404-страницу Next.js, прочие ошибки — дальше. */
export function orNotFound<T>(load: () => T): T {
  try {
    return load();
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
}
