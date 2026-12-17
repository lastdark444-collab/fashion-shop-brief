"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminNav } from "@/config/admin";
import { cn } from "@/lib/utils";

/** Разделы админки; активный — подчёркнут. На узком экране — горизонтальная лента. */
export function AdminNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav aria-label="Разделы админки" className={className}>
      <ul className="flex gap-6 overflow-x-auto md:flex-col md:gap-1 md:overflow-visible">
        {adminNav.map((item) => (
          <li key={item.href} className="shrink-0">
            <Link
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center text-xs tracking-caps whitespace-nowrap uppercase underline-offset-4 hover:underline",
                "aria-[current=page]:underline aria-[current=page]:decoration-2",
              )}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
