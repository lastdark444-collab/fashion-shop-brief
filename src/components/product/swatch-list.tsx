import type { ColorDto } from "@/shared/dto";

const VISIBLE_SWATCHES = 2;

/** Кружки цветов: первые два и «+N», если цветов больше. Полный список — для скринридера. */
export function SwatchList({ colors }: { colors: ColorDto[] }) {
  if (colors.length === 0) return null;
  const hidden = colors.length - VISIBLE_SWATCHES;

  return (
    <div className="flex shrink-0 items-center gap-1">
      <span className="sr-only">Цвета: {colors.map((color) => color.name).join(", ")}</span>
      {colors.slice(0, VISIBLE_SWATCHES).map((color) => (
        <span
          key={color.id}
          aria-hidden
          title={color.name}
          className="size-2.5 rounded-full border border-foreground/15"
          style={{ backgroundColor: color.hex }}
        />
      ))}
      {hidden > 0 && (
        <span aria-hidden className="text-caption text-muted-foreground">
          +{hidden}
        </span>
      )}
    </div>
  );
}
