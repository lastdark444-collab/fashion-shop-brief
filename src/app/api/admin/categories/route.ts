import { NextResponse } from "next/server";
import { categorySchema } from "@/shared/schemas/admin";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

/** Категории с числом товаров. */
export const GET = route(async () => {
  const admin = await requireAdmin();
  return getContainer().adminCategoryService.list(admin);
});

export const POST = route(async (request) => {
  const admin = await requireAdmin();
  const input = parseInput(categorySchema, await readJson(request));
  return NextResponse.json(getContainer().adminCategoryService.create(admin, input), {
    status: 201,
  });
});
