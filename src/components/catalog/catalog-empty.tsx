"use client";

import { useCatalog } from "@/components/catalog/catalog-provider";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";

export function CatalogEmpty() {
  const { reset } = useCatalog();

  return (
    <EmptyState
      title="Ничего не нашлось"
      text="Под эти фильтры нет товаров. Уберите часть условий или сбросьте фильтры целиком."
      action={
        <Button variant="outline" onClick={reset}>
          Сбросить фильтры
        </Button>
      }
    />
  );
}
