import type { Metadata } from "next";
import Link from "next/link";
import { parseCatalogParams } from "@/shared/schemas/catalog";
import { catalogUrl, toCatalogState } from "@/shared/lib/catalog-url";
import { formatProductCount } from "@/shared/lib/format";
import { CATALOG_TITLE, collectionTitles } from "@/config/catalog";
import { ActiveFilters } from "@/components/catalog/active-filters";
import { CatalogEmpty } from "@/components/catalog/catalog-empty";
import { CatalogProvider } from "@/components/catalog/catalog-provider";
import { CatalogResults } from "@/components/catalog/catalog-results";
import { FilterPanel } from "@/components/catalog/filter-panel";
import { MobileFilters } from "@/components/catalog/mobile-filters";
import { Pagination } from "@/components/catalog/pagination";
import { SortSelect } from "@/components/catalog/sort-select";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { EmptyState } from "@/components/common/empty-state";
import { ProductGrid } from "@/components/product/product-grid";
import { Button } from "@/components/ui/button";
import { getContainer } from "@/server/container";
import { orNotFound } from "@/server/http/not-found";

function catalogTitle(categoryName: string | undefined, collection: string | undefined): string {
  return categoryName ?? (collection && collectionTitles[collection]) ?? CATALOG_TITLE;
}

export async function generateMetadata({ searchParams }: PageProps<"/catalog">): Promise<Metadata> {
  const query = parseCatalogParams(await searchParams);
  const category = query.category
    ? getContainer()
        .catalogService.listCategories()
        .find((c) => c.slug === query.category)
    : undefined;
  return { title: catalogTitle(category?.name, query.collection) };
}

export default async function CatalogPage({ searchParams }: PageProps<"/catalog">) {
  const query = parseCatalogParams(await searchParams);
  const { catalogService } = getContainer();

  // На витрине ещё нет ни одного товара: без фильтров и пустой сетки
  if (!catalogService.hasProducts()) {
    return (
      <div className="container-page pt-4 pb-16 md:pt-8 md:pb-24">
        <Breadcrumbs items={[{ label: "Главная", href: "/" }, { label: CATALOG_TITLE }]} />
        <h1 className="mt-4 text-lg tracking-heading uppercase md:mt-6 md:text-2xl">
          {CATALOG_TITLE}
        </h1>
        <EmptyState
          title="Пока здесь пусто"
          text="Загляните позже — скоро здесь появятся новые вещи."
          action={
            <Button asChild variant="outline">
              <Link href="/">На главную</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const list = orNotFound(() => catalogService.listProducts(query));
  const filters = catalogService.getFilters(query.category);
  const state = toCatalogState(query);
  const category = filters.categories.find((c) => c.slug === query.category);
  const title = catalogTitle(category?.name, query.collection);

  return (
    <CatalogProvider state={state}>
      <div className="container-page pt-4 pb-16 md:pt-8 md:pb-24">
        <Breadcrumbs
          items={[
            { label: "Главная", href: "/" },
            category ? { label: CATALOG_TITLE, href: catalogUrl() } : { label: CATALOG_TITLE },
            ...(category ? [{ label: category.name }] : []),
          ]}
        />

        <div className="mt-4 flex items-baseline justify-between gap-4 md:mt-6">
          <h1 className="text-lg tracking-heading uppercase md:text-2xl">{title}</h1>
          <p className="shrink-0 text-sm text-muted-foreground" aria-live="polite">
            {formatProductCount(list.total)}
          </p>
        </div>

        <div className="mt-6 lg:catalog-layout">
          <aside aria-label="Фильтры" className="hidden lg:block">
            <div className="sticky top-below-header max-h-below-header-max overflow-y-auto pr-2 pb-6">
              <FilterPanel filters={filters} idPrefix="desktop" />
            </div>
          </aside>

          <div className="min-w-0">
            {/* Телефон: «Фильтры» | сортировка, плашки ниже. Десктоп: плашки | сортировка */}
            <div className="flex items-start gap-2">
              <MobileFilters filters={filters} total={list.total} />
              <div className="hidden min-w-0 flex-1 lg:block">
                <ActiveFilters categories={filters.categories} />
              </div>
              <SortSelect className="ml-auto w-auto min-w-0 shrink-0 lg:w-56" />
            </div>
            <div className="mt-3 empty:hidden lg:hidden">
              <ActiveFilters categories={filters.categories} />
            </div>

            <div className="mt-6">
              <CatalogResults>
                {/* Невидимый h2: между h1 страницы и h3 карточек не должно быть пропуска уровня */}
                <h2 className="sr-only">Товары</h2>
                {list.items.length > 0 ? (
                  <ProductGrid products={list.items} layout="catalog" />
                ) : (
                  <CatalogEmpty />
                )}
                <Pagination state={state} pageCount={list.pageCount} />
              </CatalogResults>
            </div>
          </div>
        </div>
      </div>
    </CatalogProvider>
  );
}
