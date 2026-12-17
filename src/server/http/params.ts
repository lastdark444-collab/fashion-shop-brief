import { z } from "zod";
import { parseInput } from "@/server/validation";

const idParam = z.object({ id: z.coerce.number().int().positive() });

/** id из сегмента пути ([id]): не число — 400, а не запрос в БД. */
export async function readIdParam(params: Promise<{ id: string }>): Promise<number> {
  return parseInput(idParam, await params).id;
}

/** Query-параметры как объект для Zod-схемы. */
export function readQuery(request: Request): Record<string, string> {
  return Object.fromEntries(new URL(request.url).searchParams);
}
