"use client";

import Link from "next/link";
import type { ProductCardDto } from "@/shared/dto";
import { catalogUrl } from "@/shared/lib/catalog-url";
import { formatProductCount } from "@/shared/lib/format";
import { EmptyState } from "@/components/common/empty-state";
import { ProductGrid } from "@/components/product/product-grid";
import { Button } from "@/components/ui/button";
import { useFavoritesStore } from "@/stores/favorites-store";

/**
 * Список избранного. Карточки пришли с сервера; когда стор загружен, показываем только те,
 * что всё ещё в избранном, — снятое сердечко убирает карточку сразу.
 */
export function FavoritesList({ initialProducts }: { initialProducts: ProductCardDto[] }) {
  const ids = useFavoritesStore((s) => s.ids);
  const ready = useFavoritesStore((s) => s.status === "ready" && s.mode === "user");
  const products = ready ? initialProducts.filter((p) => ids.includes(p.id)) : initialProducts;

  if (products.length === 0) {
    return (
      <EmptyState
        title="В избранном пока пусто"
        text="Нажмите на сердечко на карточке товара — он появится здесь."
        action={
          <Button asChild variant="outline">
            <Link href={catalogUrl()}>Перейти в каталог</Link>
          </Button>
        }
      />
    );
  }

  return (
    <section aria-labelledby="favorites-products">
      <h2 id="favorites-products" className="sr-only">
        Товары в избранном
      </h2>
      <p className="mb-6 text-sm text-muted-foreground" aria-live="polite">
        {formatProductCount(products.length)}
      </p>
      <ProductGrid products={products} />
    </section>
  );
}
