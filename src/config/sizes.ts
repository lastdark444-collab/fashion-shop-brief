/** Наборы размеров (ТЗ 4.7): категория задаёт набор, сетка остатков строится по нему. */
export const SIZE_SETS = {
  clothing: ["XS", "S", "M", "L", "XL"],
  shoes: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"],
  one_size: ["ONE SIZE"],
} as const satisfies Record<string, readonly string[]>;

export type SizeSet = keyof typeof SIZE_SETS;

export const SIZE_SET_KEYS = Object.keys(SIZE_SETS) as SizeSet[];

export const SIZE_SET_LABELS: Record<SizeSet, string> = {
  clothing: "Одежда (XS–XL)",
  shoes: "Обувь (36–45)",
  one_size: "Один размер",
};
