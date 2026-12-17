"use client";

import type { CatalogFiltersDto } from "@/shared/dto";
import { categoryPatch, toggleValue } from "@/shared/lib/catalog-url";
import { useCatalog } from "@/components/catalog/catalog-provider";
import { FilterGroup } from "@/components/catalog/filter-group";
import { PriceFilter } from "@/components/catalog/price-filter";
import { OptionChip, Swatch } from "@/components/common/option-chip";
import { cn } from "@/lib/utils";

const ALL_CATEGORIES = "";

/** Все фильтры каталога. Один компонент для колонки на десктопе и панели на телефоне. */
export function FilterPanel({
  filters,
  idPrefix,
}: {
  filters: CatalogFiltersDto;
  idPrefix: string;
}) {
  const { state, update } = useCatalog();

  const categoryOptions = [
    { value: ALL_CATEGORIES, label: "Все товары" },
    ...filters.categories.map((category) => ({ value: category.slug, label: category.name })),
  ];

  return (
    <div>
      <FilterGroup legend="Категория">
        <ul>
          {categoryOptions.map((option) => {
            const checked = (state.category ?? ALL_CATEGORIES) === option.value;
            return (
              <li key={option.value}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                  <input
                    type="radio"
                    name={`${idPrefix}-category`}
                    value={option.value}
                    checked={checked}
                    onChange={() => update(categoryPatch(option.value || undefined))}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className="size-3.5 rounded-full border border-foreground peer-checked:border-4 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"
                  />
                  <span className={cn(checked && "underline underline-offset-4")}>
                    {option.label}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </FilterGroup>

      {filters.sizes.length > 0 && (
        <FilterGroup legend="Размер">
          <div className="grid grid-cols-4 gap-2 lg:grid-cols-3">
            {filters.sizes.map((size) => (
              <OptionChip
                key={size}
                type="checkbox"
                name={`${idPrefix}-size`}
                value={size}
                checked={state.size.includes(size)}
                onChange={() => update({ size: toggleValue(state.size, size) })}
                className={cn(size.length > 3 && "col-span-2")}
              >
                {size}
              </OptionChip>
            ))}
          </div>
        </FilterGroup>
      )}

      {filters.colors.length > 0 && (
        <FilterGroup legend="Цвет">
          <div className="flex flex-wrap gap-2">
            {filters.colors.map((color) => (
              <OptionChip
                key={color.name}
                type="checkbox"
                name={`${idPrefix}-color`}
                value={color.name}
                checked={state.color.includes(color.name)}
                onChange={() => update({ color: toggleValue(state.color, color.name) })}
                selectedStyle="outline"
              >
                <Swatch hex={color.hex} />
                {color.name}
              </OptionChip>
            ))}
          </div>
        </FilterGroup>
      )}

      <FilterGroup legend="Цена, ₽">
        <PriceFilter
          // Новый key сбрасывает черновик ползунка, когда цена или категория меняются в URL
          key={`${state.category ?? ""}:${state.minPrice ?? ""}:${state.maxPrice ?? ""}`}
          bounds={filters.price}
        />
      </FilterGroup>
    </div>
  );
}
