import Link from "next/link";
import type { ReactNode } from "react";
import type { UserDto } from "@/shared/dto";
import { brand } from "@/config/brand";
import { AdminLogout } from "@/components/admin/admin-logout";
import { AdminNav } from "@/components/admin/admin-nav";
import { Toaster } from "@/components/ui/sonner";

const linkClass =
  "flex min-h-11 items-center text-xs tracking-caps uppercase underline-offset-4 hover:underline";

/**
 * Каркас админки (ТЗ 5.5): белый фон, чёрный текст, тонкие линии.
 * От 768 px — колонка навигации слева, на телефоне — лента разделов сверху.
 */
export function AdminShell({ admin, children }: { admin: UserDto; children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col md:flex-row">
      <aside className="shrink-0 border-b border-border px-4 pt-3 md:sticky md:top-0 md:h-svh md:w-56 md:border-r md:border-b-0 md:px-6 md:pt-6">
        <div className="flex items-center justify-between md:block">
          <Link
            href="/admin"
            className="flex min-h-11 items-center text-sm font-medium tracking-logo uppercase"
          >
            {brand.name}
            <span className="ml-2 text-caption tracking-caps text-muted-foreground">админка</span>
          </Link>
          <div className="flex gap-4 md:hidden">
            <Link href="/" className={linkClass}>
              На сайт
            </Link>
            <AdminLogout />
          </div>
        </div>
        <AdminNav className="mt-1 md:mt-8" />
        <div className="mt-10 hidden border-t border-border pt-4 md:block">
          <p className="truncate text-xs text-muted-foreground">{admin.email}</p>
          <Link href="/" className={linkClass}>
            На сайт
          </Link>
          <AdminLogout />
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 pt-6 pb-16 md:px-10 md:pt-8">{children}</main>
      <Toaster />
    </div>
  );
}
