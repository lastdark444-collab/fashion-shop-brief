"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import type { CategoryDto, UserDto } from "@/shared/dto";
import { brand } from "@/config/brand";
import { ADMIN_HREF } from "@/config/admin";
import { mainNav } from "@/config/navigation";
import { catalogUrl } from "@/shared/lib/catalog-url";
import { HeaderIconButton } from "@/components/layout/header-icon-button";
import { Button } from "@/components/ui/button";
import { useAuthActions } from "@/hooks/use-auth-actions";
import { useUiStore } from "@/stores/ui-store";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const linkClass = "flex min-h-11 items-center";

/** Бургер-меню для экранов уже 1024 px: разделы, категории каталога и аккаунт. */
export function MobileMenu({
  categories,
  user,
}: {
  categories: CategoryDto[];
  user: UserDto | null;
}) {
  const [catalog, ...rest] = mainNav;
  const openAuth = useUiStore((s) => s.openAuth);
  const { logout } = useAuthActions();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <HeaderIconButton aria-label="Открыть меню" className="lg:hidden">
          <Menu aria-hidden className="size-5" strokeWidth={1.25} />
        </HeaderIconButton>
      </SheetTrigger>
      <SheetContent side="right" className="gap-0 overflow-y-auto px-4 pt-3 pb-8">
        <SheetTitle className="flex h-11 items-center text-xs tracking-logo uppercase">
          {brand.name}
        </SheetTitle>
        <SheetDescription className="sr-only">Разделы магазина</SheetDescription>
        <nav aria-label="Мобильное меню" className="mt-6">
          <ul className="text-sm tracking-caps uppercase">
            <li>
              <SheetClose asChild>
                <Link href={catalog.href} className={linkClass}>
                  {catalog.label}
                </Link>
              </SheetClose>
              <ul className="mb-3 border-l border-border pl-4 text-sm tracking-normal normal-case">
                {categories.map((category) => (
                  <li key={category.id}>
                    <SheetClose asChild>
                      <Link href={catalogUrl({ category: category.slug })} className={linkClass}>
                        {category.name}
                      </Link>
                    </SheetClose>
                  </li>
                ))}
              </ul>
            </li>
            {rest.map((item) => (
              <li key={item.label}>
                <SheetClose asChild>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </SheetClose>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-auto border-t border-border pt-5">
          {user ? (
            <>
              <p className="text-sm">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              {user.role === "admin" && (
                <SheetClose asChild>
                  <Button asChild className="mt-4 w-full">
                    <Link href={ADMIN_HREF}>Админка</Link>
                  </Button>
                </SheetClose>
              )}
              <SheetClose asChild>
                <Button variant="outline" className="mt-4 w-full" onClick={() => void logout()}>
                  Выйти
                </Button>
              </SheetClose>
            </>
          ) : (
            <div className="grid gap-2">
              <SheetClose asChild>
                <Button onClick={() => openAuth({ step: "login" })}>Войти</Button>
              </SheetClose>
              <SheetClose asChild>
                <Button variant="outline" onClick={() => openAuth({ step: "register" })}>
                  Регистрация
                </Button>
              </SheetClose>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
