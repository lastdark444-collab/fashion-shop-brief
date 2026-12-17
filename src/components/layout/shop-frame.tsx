import { connection } from "next/server";
import type { ReactNode } from "react";
import { ClientRoot } from "@/components/layout/client-root";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getContainer } from "@/server/container";
import { getCurrentUser } from "@/server/http/session";

/**
 * Рамка витрины: шапка, подвал и глобальные окна (корзина, вход). Общая для (shop)/layout
 * и страницы 404 — она рендерится в корневом layout, вне группы витрины.
 */
export async function ShopFrame({ children }: { children: ReactNode }) {
  // Категории и пользователь нужны шапке и подвалу; читаем на каждый запрос, а не при сборке.
  await connection();
  const { catalogService } = getContainer();
  const categories = catalogService.listCategories();
  const user = await getCurrentUser();

  return (
    <>
      <SiteHeader categories={categories} user={user} />
      <main className="flex-1">{children}</main>
      <SiteFooter categories={catalogService.listCategoriesWithProducts()} />
      <ClientRoot userId={user?.id ?? null} />
    </>
  );
}
