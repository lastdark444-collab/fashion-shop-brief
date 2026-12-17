import type { ProductCardDto } from "@/shared/dto";
import type { CategoryTileConfig } from "@/config/home";
import { CategoryTile } from "@/components/home/category-tile";
import { ProductCard } from "@/components/product/product-card";
import { cn } from "@/lib/utils";

interface TileWithProduct {
  tile: CategoryTileConfig;
  product: ProductCardDto | undefined;
}

/** Карточка товара по центру ячейки шахматной сетки. */
function TileProduct({ product, className }: { product?: ProductCardDto; className?: string }) {
  if (!product) return <div aria-hidden className={cn("hidden md:block", className)} />;
  return (
    <div className={cn("flex items-center justify-center py-6 md:aspect-tile md:py-0", className)}>
      <ProductCard
        product={product}
        sizes="(min-width: 768px) 25vw, 66vw"
        className="w-2/3 max-w-xs md:w-1/2"
      />
    </div>
  );
}

/**
 * Сетка 2×2 в шахматном порядке: «Для женщин» | товар / товар | «Для мужчин».
 * На телефоне одна колонка, и каждая плитка идёт перед своим товаром.
 */
export function CategoryTiles({ women, men }: { women: TileWithProduct; men: TileWithProduct }) {
  return (
    <section
      id="categories"
      aria-label="Категории"
      className="container-page scroll-mt-(--header-h) py-10 md:py-16"
    >
      <div className="grid gap-2 md:grid-cols-2 md:gap-4">
        <CategoryTile tile={women.tile} />
        <TileProduct product={women.product} />
        <TileProduct product={men.product} className="order-last md:order-none" />
        <CategoryTile tile={men.tile} />
      </div>
    </section>
  );
}
