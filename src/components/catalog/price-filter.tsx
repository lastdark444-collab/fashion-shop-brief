"use client";

import { useState } from "react";
import { PRICE_STEP } from "@/config/catalog";
import { useCatalog } from "@/components/catalog/catalog-provider";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";

type Range = [number, number];

const floorToStep = (value: number) => Math.floor(value / PRICE_STEP) * PRICE_STEP;
const ceilToStep = (value: number) => Math.ceil(value / PRICE_STEP) * PRICE_STEP;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Цена: ползунок с двумя бегунками и поля «от/до». Пока тянут ползунок или печатают,
 * меняется только черновик; в URL значение уходит по отпусканию, blur или Enter.
 * Родитель задаёт key от текущих значений, поэтому черновик сбрасывается при смене URL.
 */
export function PriceFilter({ bounds }: { bounds: { min: number; max: number } }) {
  const { state, update } = useCatalog();
  const low = floorToStep(bounds.min);
  const high = Math.max(ceilToStep(bounds.max), low + PRICE_STEP);
  const [draft, setDraft] = useState<Range>([
    clamp(state.minPrice ?? low, low, high),
    clamp(state.maxPrice ?? high, low, high),
  ]);

  const commit = ([from, to]: Range) => {
    const min = clamp(Math.min(from, to), low, high);
    const max = clamp(Math.max(from, to), low, high);
    setDraft([min, max]);
    const next = { minPrice: min > low ? min : undefined, maxPrice: max < high ? max : undefined };
    if (next.minPrice !== state.minPrice || next.maxPrice !== state.maxPrice) update(next);
  };

  const setPart = (index: 0 | 1, raw: string) => {
    const digits = raw.replace(/\D/g, "");
    const value = digits === "" ? (index === 0 ? low : high) : Number(digits);
    setDraft((prev) => (index === 0 ? [value, prev[1]] : [prev[0], value]));
  };

  return (
    <div>
      <Slider
        min={low}
        max={high}
        step={PRICE_STEP}
        minStepsBetweenThumbs={1}
        value={draft}
        onValueChange={(value) => setDraft([value[0], value[1]])}
        onValueCommit={(value) => commit([value[0], value[1]])}
        thumbLabels={["Цена от", "Цена до"]}
      />
      <div className="mt-2 grid grid-cols-2 gap-2">
        {(["от", "до"] as const).map((label, index) => (
          <label key={label} className="relative block">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted-foreground">
              {label}
            </span>
            <Input
              inputMode="numeric"
              autoComplete="off"
              aria-label={`Цена ${label}, ₽`}
              value={String(draft[index])}
              onChange={(event) => setPart(index as 0 | 1, event.target.value)}
              onBlur={() => commit(draft)}
              onKeyDown={(event) => {
                if (event.key === "Enter") commit(draft);
              }}
              className="pl-9"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
