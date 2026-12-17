import type { ProductCardDto } from "@/shared/dto";
import { TextLink } from "@/components/common/text-link";
import { ProductGrid } from "@/components/product/product-grid";

/** Секция главной: заголовок капсом слева, «Перейти в каталог» справа, ряд карточек. */
export function ProductSection({
  id,
  title,
  href,
  products,
  linkLabel = "Перейти в каталог",
}: {
  id: string;
  title: string;
  href: string;
  products: ProductCardDto[];
  linkLabel?: string;
}) {
  const headingId = `${id}-title`;

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="container-page scroll-mt-(--header-h) py-10 md:py-16"
    >
      <div className="mb-3 flex items-center justify-between gap-4 md:mb-5">
        <h2 id={headingId} className="text-sm tracking-heading uppercase md:text-base">
          {title}
        </h2>
        <TextLink href={href}>{linkLabel}</TextLink>
      </div>
      <ProductGrid products={products} emptyText="Скоро здесь появятся товары" />
    </section>
  );
}
