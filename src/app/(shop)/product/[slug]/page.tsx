import type { Metadata } from "next";
import { catalogUrl } from "@/shared/lib/catalog-url";
import { CATALOG_TITLE, RELATED_PRODUCTS_COUNT } from "@/config/catalog";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { ProductSection } from "@/components/common/product-section";
import { ProductView } from "@/components/product/product-view";
import { getContainer } from "@/server/container";
import { isAdmin } from "@/server/auth/policy";
import { orNotFound } from "@/server/http/not-found";
import { getCurrentUser } from "@/server/http/session";

/**
 * Черновик и архив видит только администратор по ссылке «Предпросмотр» (?preview=1).
 * Роль проверяется на сервере по сессии; для остальных такой товар — 404.
 */
async function loadProduct(
  slug: string,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
) {
  const preview = (await searchParams).preview === "1" && isAdmin(await getCurrentUser());
  const product = orNotFound(() =>
    getContainer().catalogService.getProduct(slug, { includeUnpublished: preview }),
  );
  return { product, preview };
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { product, preview } = await loadProduct((await params).slug, searchParams);
  return {
    title: product.name,
    description: product.description,
    ...(preview ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function ProductPage({ params, searchParams }: PageProps<"/product/[slug]">) {
  const { catalogService } = getContainer();
  const { product, preview } = await loadProduct((await params).slug, searchParams);
  const related = catalogService.getRelated(product, RELATED_PRODUCTS_COUNT);
  const categoryHref = catalogUrl({ category: product.category.slug });

  return (
    <>
      <div className="container-page pt-4 md:pt-8">
        {preview && (
          <p
            role="status"
            className="mb-4 border border-foreground px-4 py-3 text-xs tracking-caps uppercase"
          >
            Предпросмотр: покупатели видят этот товар только после публикации
          </p>
        )}
        <Breadcrumbs
          items={[
            { label: CATALOG_TITLE, href: catalogUrl() },
            { label: product.category.name, href: categoryHref },
            { label: product.name },
          ]}
        />
        <div className="mt-4 md:mt-6">
          {/* key — чтобы при переходе на другой товар выбор цвета и размера сбрасывался */}
          <ProductView key={product.id} product={product} />
        </div>
      </div>
      {related.length > 0 && (
        <ProductSection
          id="related"
          title="Вам может понравиться"
          href={categoryHref}
          products={related}
        />
      )}
    </>
  );
}
