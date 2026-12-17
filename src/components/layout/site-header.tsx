"use client";

import { Heart, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CategoryDto, UserDto } from "@/shared/dto";
import { AccountMenu } from "@/components/layout/account-menu";
import { brand } from "@/config/brand";
import { ACCOUNT_LABEL, mainNav } from "@/config/navigation";
import {
  HeaderIconButton,
  headerIconClass,
  headerTextClass,
} from "@/components/layout/header-icon-button";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { useScrolled } from "@/hooks/use-scrolled";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";

/** Страницы, где шапка лежит прозрачной поверх первого экрана. */
const OVERLAY_PATHS = new Set(["/"]);

const iconProps = { "aria-hidden": true, className: "size-5", strokeWidth: 1.25 } as const;

export function SiteHeader({
  categories,
  user,
}: {
  categories: CategoryDto[];
  /** Из серверного layout (cookie сессии); после входа/выхода обновляется router.refresh() */
  user: UserDto | null;
}) {
  const pathname = usePathname();
  const scrolled = useScrolled();
  const transparent = OVERLAY_PATHS.has(pathname) && !scrolled;
  const cartCount = useCartStore((s) => s.cart.count);
  const openModal = useUiStore((s) => s.openModal);
  const openAuth = useUiStore((s) => s.openAuth);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-(--header-h) border-b transition-colors duration-200",
        // Поверх затемнённого фото — белый текст; после начала прокрутки — обычная белая шапка
        transparent
          ? "border-transparent bg-transparent text-inverse-foreground [&_:focus-visible]:outline-inverse-foreground"
          : "border-border bg-background text-foreground",
      )}
    >
      {/* Телефон: логотип слева, иконки справа. От 1024 px: меню слева, логотип по центру, аккаунт и иконки справа */}
      <div className="container-page flex h-full items-center justify-between gap-6 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <Link
          href="/"
          className="-ml-1 flex min-h-11 items-center px-1 text-base font-medium tracking-logo uppercase lg:col-start-2 lg:row-start-1 lg:ml-0 lg:text-2xl"
        >
          {brand.name}
        </Link>

        <nav aria-label="Основное меню" className="hidden lg:col-start-1 lg:row-start-1 lg:block">
          <ul className="flex items-center gap-8">
            {mainNav.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className={headerTextClass}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="-mr-3 flex items-center justify-self-end">
          {user ? (
            <AccountMenu user={user} className="mr-3 hidden lg:flex" />
          ) : (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => openAuth()}
              className={cn(headerTextClass, "mr-3 hidden lg:flex")}
            >
              {ACCOUNT_LABEL}
            </button>
          )}
          <Link href="/favorites" aria-label="Избранное" className={headerIconClass}>
            <Heart {...iconProps} />
          </Link>
          <HeaderIconButton
            aria-label={cartCount > 0 ? `Корзина, товаров: ${cartCount}` : "Корзина"}
            aria-haspopup="dialog"
            onClick={() => openModal("cart")}
          >
            <ShoppingBag {...iconProps} />
            {cartCount > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-1.5 right-0.5 min-w-4 rounded-full px-1 text-center text-caption transition-colors duration-200",
                  transparent
                    ? "bg-inverse-foreground text-foreground"
                    : "bg-foreground text-background",
                )}
              >
                {cartCount}
              </span>
            )}
          </HeaderIconButton>
          <MobileMenu categories={categories} user={user} />
        </div>
      </div>
    </header>
  );
}
