import type { Metadata } from "next";
import { connection } from "next/server";
import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminOrNotFound } from "@/server/auth/guards";
import { isAdmin } from "@/server/auth/policy";
import { getCurrentUser } from "@/server/http/session";

/** Шаблон заголовка «… — админка» только для администратора; остальным — как у обычной 404. */
export async function generateMetadata(): Promise<Metadata> {
  const robots = { index: false, follow: false };
  return isAdmin(await getCurrentUser())
    ? { title: { default: "Админка", template: "%s — админка" }, robots }
    : { robots };
}

/**
 * Первый рубеж доступа (ТЗ 4.7): роль из БД по сессии. Гость и покупатель получают обычную 404 —
 * админка не выдаёт, что существует. API (/api/admin/*) проверяет роль отдельно и отвечает 403.
 */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await connection();
  const admin = await getAdminOrNotFound();
  return <AdminShell admin={admin}>{children}</AdminShell>;
}
