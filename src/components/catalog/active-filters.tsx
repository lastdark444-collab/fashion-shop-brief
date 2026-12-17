"use client";

import { X } from "lucide-react";
import type { CategoryDto } from "@/shared/dto";
import type { CatalogState } from "@/shared/lib/catalog-url";
import { categoryPatch } from "@/shared/lib/catalog-url";
import { formatPrice, rublesToKop } from "@/shared/lib/format";
import { collectionTitles } from "@/config/catalog";
import { useCatalog } from "@/components/catalog/catalog-provider";

interface Chip {
  key: string;
  label: string;
  remove: Partial<CatalogState>;
}

function buildChips(state: CatalogState, categories: CategoryDto[]): Chip[] {
  const chips: Chip[] = [];
  if (state.collection) {
    chips.push({
      key: "collection",
      label: collectionTitles[state.collection] ?? state.collection,
      remove: { collection: undefined },
    });
  }
  if (state.category) {
    const name = categories.find((c) => c.slug === state.category)?.name ?? state.category;
    chips.push({
      key: "category",
      label: name,
      remove: categoryPatch(undefined),
    });
  }
  for (const size of state.size) {
    chips.push({
      key: `size-${size}`,
      label: size,
      remove: { size: state.size.filter((s) => s !== size) },
    });
  }
  for (const color of state.color) {
    chips.push({
      key: `color-${color}`,
      label: color,
      remove: { color: state.color.filter((c) => c !== color) },
    });
  }
  if (state.minPrice !== undefined || state.maxPrice !== undefined) {
    const from =
      state.minPrice !== undefined ? `от ${formatPrice(rublesToKop(state.minPrice))}` : "";
    const to = state.maxPrice !== undefined ? `до ${formatPrice(rublesToKop(state.maxPrice))}` : "";
    chips.push({
      key: "price",
      label: [from, to].filter(Boolean).join(" "),
      remove: { minPrice: undefined, maxPrice: undefined },
    });
  }
  return chips;
}

/** Включённые фильтры плашками с крестиком; «Сбросить всё» — когда их больше одного. */
export function ActiveFilters({ categories }: { categories: CategoryDto[] }) {
  const { state, update, reset } = useCatalog();
  const chips = buildChips(state, categories);
  if (chips.length === 0) return null;

  return (
    <ul aria-label="Выбранные фильтры" className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <li key={chip.key}>
          <button
            type="button"
            onClick={() => update(chip.remove)}
            aria-label={`Убрать фильтр: ${chip.label}`}
            className="flex min-h-11 items-center gap-1.5 rounded-sm bg-muted pr-2.5 pl-3 text-sm transition-colors hover:bg-border"
          >
            {chip.label}
            <X aria-hidden className="size-3.5" strokeWidth={1.5} />
          </button>
        </li>
      ))}
      {chips.length > 1 && (
        <li>
          <button
            type="button"
            onClick={reset}
            className="min-h-11 px-2 text-sm underline underline-offset-4 hover:decoration-2"
          >
            Сбросить всё
          </button>
        </li>
      )}
    </ul>
  );
}
