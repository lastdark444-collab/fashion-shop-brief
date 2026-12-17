"use client";

import type { ProductSort } from "@/shared/schemas/catalog";
import { sortOptions } from "@/config/catalog";
import { useCatalog } from "@/components/catalog/catalog-provider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function SortSelect({ className }: { className?: string }) {
  const { state, update } = useCatalog();

  return (
    <Select value={state.sort} onValueChange={(value) => update({ sort: value as ProductSort })}>
      <SelectTrigger aria-label="Сортировка" className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        {sortOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
