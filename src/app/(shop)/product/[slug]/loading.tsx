import { Skeleton } from "@/components/ui/skeleton";

export default function ProductLoading() {
  return (
    <div className="container-page pt-4 md:pt-8" role="status" aria-label="Загружаем товар">
      <Skeleton className="h-4 w-48 rounded-none" />
      <div className="mt-4 md:mt-6 lg:grid lg:grid-cols-12 lg:gap-10 xl:gap-16">
        <Skeleton className="aspect-product w-full rounded-none bg-surface lg:col-span-7" />
        <div className="mt-6 space-y-3 lg:col-span-5 lg:mt-0">
          <Skeleton className="h-6 w-3/4 rounded-none" />
          <Skeleton className="h-5 w-24 rounded-none" />
          <Skeleton className="mt-8 h-11 w-full rounded-none" />
          <Skeleton className="h-11 w-full rounded-none" />
          <Skeleton className="mt-4 h-12 w-full rounded-none" />
        </div>
      </div>
    </div>
  );
}
