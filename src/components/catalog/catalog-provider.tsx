"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useMemo, useOptimistic, useTransition } from "react";
import type { ReactNode } from "react";
import type { CatalogState } from "@/shared/lib/catalog-url";
import { catalogUrl } from "@/shared/lib/catalog-url";

interface CatalogContextValue {
  /** Состояние из URL; во время перехода — уже новое (оптимистично). */
  state: CatalogState;
  /** Меняет фильтры: новая запись в истории, страница сбрасывается на первую. */
  update: (patch: Partial<CatalogState>) => void;
  /** Сбрасывает все фильтры, сортировку оставляет. */
  reset: () => void;
  isPending: boolean;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export const EMPTY_FILTERS = {
  category: undefined,
  collection: undefined,
  size: [],
  color: [],
  minPrice: undefined,
  maxPrice: undefined,
} satisfies Partial<CatalogState>;

/** Единая точка изменения фильтров каталога: всё состояние живёт в URL. */
export function CatalogProvider({ state, children }: { state: CatalogState; children: ReactNode }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(state);

  const update = useCallback(
    (patch: Partial<CatalogState>) => {
      const next: CatalogState = { ...optimistic, page: 1, ...patch };
      startTransition(() => {
        setOptimistic(next);
        router.push(catalogUrl(next), { scroll: false });
      });
    },
    [optimistic, router, setOptimistic],
  );

  const value = useMemo<CatalogContextValue>(
    () => ({ state: optimistic, update, reset: () => update(EMPTY_FILTERS), isPending }),
    [optimistic, update, isPending],
  );

  return <CatalogContext value={value}>{children}</CatalogContext>;
}

export function useCatalog(): CatalogContextValue {
  const context = use(CatalogContext);
  if (!context) throw new Error("useCatalog вызван вне CatalogProvider");
  return context;
}
