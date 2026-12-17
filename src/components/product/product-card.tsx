import Image from "next/image";
import Link from "next/link";
import type { ProductCardDto } from "@/shared/dto";
import { FavoriteButton } from "@/components/product/favorite-button";
import { SwatchList } from "@/components/product/swatch-list";
import { cn } from "@/lib/utils";

/** Ширина карточки в сетке: 2 колонки на телефоне, 4 на десктопе. */
const DEFAULT_SIZES = "(min-width: 1024px) 25vw, 50vw";

/**
 * Единая карточка товара для всех секций: фото 4:5 на светло-сером фоне,
 * сердечко в углу, название, цена и свотчи. На hover — второй ракурс.
 */
export function ProductCard({
  product,
  sizes = DEFAULT_SIZES,
  eager = false,
  className,
}: {
  product: ProductCardDto;
  sizes?: string;
  /** Загрузить основное фото сразу, без lazy (карточки первого экрана) */
  eager?: boolean;
  className?: string;
}) {
  const [main, alt] = product.images;
  const href = `/product/${product.slug}`;

  return (
    <article className={cn("group relative", className)}>
      <Link href={href} className="block">
        <div className="relative aspect-product overflow-hidden bg-surface">
          {main && (
            <Image
              src={main.cardUrl}
              alt={main.alt}
              fill
              sizes={sizes}
              loading={eager ? "eager" : "lazy"}
              className="object-cover"
            />
          )}
          {alt && (
            <Image
              src={alt.cardUrl}
              alt=""
              aria-hidden
              fill
              sizes={sizes}
              className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
          )}
        </div>
        <div className="mt-2 flex flex-col gap-0.5 text-xs md:text-sm">
          <h3 className="line-clamp-2 group-hover:underline group-hover:underline-offset-4">
            {product.name}
          </h3>
          <div className="flex items-center justify-between gap-2">
            <p>{product.price.formatted}</p>
            <SwatchList colors={product.colors} />
          </div>
        </div>
      </Link>
      <FavoriteButton
        productId={product.id}
        productName={product.name}
        className="absolute top-0 right-0"
      />
    </article>
  );
}
