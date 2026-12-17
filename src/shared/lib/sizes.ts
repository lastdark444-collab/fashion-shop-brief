import { SIZE_SETS } from "@/config/sizes";

export const CLOTHING_SIZES = SIZE_SETS.clothing;
export const SHOE_SIZES = SIZE_SETS.shoes;
export const ONE_SIZE = SIZE_SETS.one_size[0];

const LETTER_ORDER: readonly string[] = CLOTHING_SIZES;

/** Порядок показа: буквенные размеры по росту, затем числовые, затем ONE SIZE. */
export function compareSizes(a: string, b: string): number {
  return sizeRank(a) - sizeRank(b) || a.localeCompare(b);
}

function sizeRank(size: string): number {
  const letterIndex = LETTER_ORDER.indexOf(size);
  if (letterIndex !== -1) return letterIndex;
  const numeric = Number(size);
  if (Number.isFinite(numeric)) return 100 + numeric;
  return 1000;
}
