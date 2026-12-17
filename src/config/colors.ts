/**
 * Палитра готовых цветов для формы товара (ТЗ 4.7). Одно имя — один HEX,
 * чтобы фильтр каталога по цвету был однозначным. Свой цвет можно задать в форме.
 */
export const COLOR_PALETTE = [
  { key: "black", name: "Чёрный", hex: "#111111" },
  { key: "white", name: "Белый", hex: "#FFFFFF" },
  { key: "milk", name: "Молочный", hex: "#EFE9DD" },
  { key: "beige", name: "Бежевый", hex: "#D6C4A8" },
  { key: "greyMelange", name: "Серый меланж", hex: "#A8A8A8" },
  { key: "darkGrey", name: "Тёмно-серый", hex: "#4A4A4A" },
  { key: "navy", name: "Тёмно-синий", hex: "#222B3D" },
  { key: "blue", name: "Синий", hex: "#354789" },
  { key: "lightBlue", name: "Голубой", hex: "#A9C3DB" },
  { key: "powder", name: "Пудровый", hex: "#E8C9CF" },
  { key: "burgundy", name: "Бордовый", hex: "#5C1F24" },
  { key: "olive", name: "Оливковый", hex: "#6B6B47" },
  { key: "brown", name: "Коричневый", hex: "#6B4A33" },
] as const;

export type PaletteColorKey = (typeof COLOR_PALETTE)[number]["key"];

export const paletteColor = (key: PaletteColorKey) => {
  const color = COLOR_PALETTE.find((c) => c.key === key);
  if (!color) throw new Error(`Нет цвета ${key} в палитре`);
  return color;
};
