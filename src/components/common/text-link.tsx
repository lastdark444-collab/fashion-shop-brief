import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Подчёркнутая текстовая ссылка («Перейти в каталог»). Стиль вынесен для мест, где нужен <span>. */
export const textLinkClass =
  "inline-flex min-h-11 items-center text-xs underline decoration-1 underline-offset-4 transition-[text-decoration-thickness] hover:decoration-2 md:text-sm";

export function TextLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={cn(textLinkClass, className)}>
      {children}
    </Link>
  );
}
