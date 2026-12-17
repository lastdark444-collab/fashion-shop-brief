import type { ProductCardDto } from "@/shared/dto";
import { ProductCard } from "@/components/product/product-card";
import { cn } from "@/lib/utils";

export const GRID_BASE = "grid gap-x-2 gap-y-8 md:gap-x-4";

/** row — секции главной (2/4 колонки); catalog — рядом с колонкой фильтров (2/3/4). */
export const gridLayouts = {
  row: {
    grid: "grid-cols-2 lg:grid-cols-4",
    sizes: "(min-width: 1024px) 25vw, 50vw",
  },
  catalog: {
    grid: "grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
    sizes: "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, 50vw",
  },
} as const;

export function ProductGrid({
  products,
  layout = "row",
  emptyText = "Здесь пока пусто",
}: {
  products: ProductCardDto[];
  layout?: keyof typeof gridLayouts;
  emptyText?: string;
}) {
  if (products.length === 0) {
    return <p className="py-10 text-sm text-muted-foreground">{emptyText}</p>;
  }

  const { grid, sizes } = gridLayouts[layout];
  return (
    <ul className={cn(GRID_BASE, grid)}>
      {products.map((product, index) => (
        <li key={product.id}>
          {/* Первые карточки в первом экране грузим сразу (LCP каталога) */}
          <ProductCard product={product} sizes={sizes} eager={layout === "catalog" && index < 4} />
        </li>
      ))}
    </ul>
  );
}
