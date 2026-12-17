import { ProductCardSkeleton } from "@/components/product/product-card-skeleton";
import { GRID_BASE, gridLayouts } from "@/components/product/product-grid";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

const SKELETON_CARDS = 8;

export default function CatalogLoading() {
  return (
    <div className="container-page pt-4 pb-16 md:pt-8" role="status" aria-label="Загружаем каталог">
      <Skeleton className="h-4 w-32 rounded-none" />
      <Skeleton className="mt-4 h-7 w-48 rounded-none md:mt-6" />
      <div className="mt-6 lg:catalog-layout">
        <div className="hidden lg:block">
          <Skeleton className="h-80 w-full rounded-none" />
        </div>
        <ul className={cn(GRID_BASE, gridLayouts.catalog.grid)}>
          {Array.from({ length: SKELETON_CARDS }, (_, i) => (
            <li key={i}>
              <ProductCardSkeleton />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
