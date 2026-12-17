"use client";

import { SlidersHorizontal } from "lucide-react";
import type { CatalogFiltersDto } from "@/shared/dto";
import { countActiveFilters } from "@/shared/lib/catalog-url";
import { formatProductCount } from "@/shared/lib/format";
import { useCatalog } from "@/components/catalog/catalog-provider";
import { FilterPanel } from "@/components/catalog/filter-panel";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useUiStore } from "@/stores/ui-store";

/** Кнопка «Фильтры» и выезжающая панель для экранов уже 1024 px. */
export function MobileFilters({ filters, total }: { filters: CatalogFiltersDto; total: number }) {
  const { state, reset, isPending } = useCatalog();
  const open = useUiStore((s) => s.modal === "filters");
  const setModalOpen = useUiStore((s) => s.setModalOpen);
  const active = countActiveFilters(state);

  return (
    <Sheet open={open} onOpenChange={(next) => setModalOpen("filters", next)}>
      <SheetTrigger asChild>
        <Button variant="outline" className="lg:hidden">
          <SlidersHorizontal aria-hidden strokeWidth={1.25} />
          Фильтры
          {active > 0 && <span className="tracking-normal">({active})</span>}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="gap-0 p-0 data-[side=left]:w-full data-[side=left]:sm:max-w-sm"
      >
        <div className="flex h-14 shrink-0 items-center border-b border-border px-4">
          <SheetTitle className="text-xs tracking-caps uppercase">Фильтры</SheetTitle>
          <SheetDescription className="sr-only">
            Фильтры применяются сразу, список товаров обновляется за панелью
          </SheetDescription>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-5">
          <FilterPanel filters={filters} idPrefix="mobile" />
        </div>
        {/* На узком телефоне кнопки друг под другом: «Показать 24 товара» не влезает рядом */}
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border p-4 pb-safe sm:flex-row">
          <Button variant="outline" onClick={reset} disabled={active === 0}>
            Сбросить
          </Button>
          <Button
            className="sm:flex-1"
            onClick={() => setModalOpen("filters", false)}
            aria-live="polite"
          >
            {isPending ? "Загрузка…" : `Показать ${formatProductCount(total)}`}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
