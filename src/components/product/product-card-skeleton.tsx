import { Skeleton } from "@/components/ui/skeleton";

/** Заглушка карточки на время загрузки: те же пропорции, без сдвига макета. */
export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <Skeleton className="aspect-product w-full rounded-none bg-surface" />
      <Skeleton className="mt-2 h-4 w-3/4 rounded-none" />
      <Skeleton className="mt-1.5 h-4 w-1/3 rounded-none" />
    </div>
  );
}
