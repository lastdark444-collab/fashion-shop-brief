import { NextResponse } from "next/server";
import { getContainer } from "@/server/container";
import { route } from "@/server/http/route";
import { requireCurrentUser } from "@/server/http/session";

/**
 * «Оплатить»: заказ из корзины пользователя. Тело не нужно — позиции и цены берутся из БД.
 * В одной транзакции: проверка остатков, заказ paid, списание остатков, очистка корзины.
 */
export const POST = route(async () => {
  const user = await requireCurrentUser();
  const order = getContainer().orderService.checkout(user.id);
  return NextResponse.json(order, { status: 201 });
});
