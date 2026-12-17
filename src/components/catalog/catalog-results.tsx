"use client";

import type { ReactNode } from "react";
import { useCatalog } from "@/components/catalog/catalog-provider";
import { cn } from "@/lib/utils";

/** Обёртка списка: пока грузится новый набор товаров, текущий приглушён. */
export function CatalogResults({ children }: { children: ReactNode }) {
  const { isPending } = useCatalog();
  return (
    <div
      aria-busy={isPending}
      className={cn(
        "transition-opacity duration-200",
        isPending && "pointer-events-none opacity-40",
      )}
    >
      {children}
    </div>
  );
}
