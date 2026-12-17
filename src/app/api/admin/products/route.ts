import { NextResponse } from "next/server";
import { adminProductQuerySchema, productFormSchema } from "@/shared/schemas/admin";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { readQuery } from "@/server/http/params";
import { readJson, route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

/** Список товаров: поиск, категория, статус, сортировка, страницы по 20. */
export const GET = route(async (request) => {
  const admin = await requireAdmin();
  const query = parseInput(adminProductQuerySchema, readQuery(request));
  return getContainer().adminProductService.list(admin, query);
});

/** Новый товар — черновик. Цвета, фото и размеры добавляются на странице товара. */
export const POST = route(async (request) => {
  const admin = await requireAdmin();
  const input = parseInput(productFormSchema, await readJson(request));
  return NextResponse.json(getContainer().adminProductService.create(admin, input), {
    status: 201,
  });
});
