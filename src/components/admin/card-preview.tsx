import Image from "next/image";
import type { AdminProductDto } from "@/shared/dto";

/** Как товар будет выглядеть на карточке: первое фото основного цвета, при наведении — второе. */
export function CardPreview({ product }: { product: AdminProductDto }) {
  const [main, hover] = product.colors[0]?.images ?? [];

  return (
    <figure className="group w-full max-w-56">
      <div className="relative aspect-product overflow-hidden bg-surface">
        {main ? (
          <>
            <Image src={main.cardUrl} alt="" fill sizes="224px" className="object-cover" />
            {hover && (
              <Image
                src={hover.cardUrl}
                alt=""
                fill
                sizes="224px"
                className="object-cover opacity-0 transition-opacity group-hover:opacity-100"
              />
            )}
          </>
        ) : (
          <span className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-muted-foreground">
            Здесь будет первое фото
          </span>
        )}
      </div>
      <figcaption className="mt-2 text-xs">
        <span className="block">{product.name}</span>
        <span className="mt-0.5 flex items-center justify-between gap-2">
          {product.price.formatted}
          <span className="flex gap-1">
            {product.colors.slice(0, 2).map((color) => (
              <span
                key={color.id}
                aria-hidden
                className="size-2.5 rounded-full border border-border"
                style={{ backgroundColor: color.hex }}
              />
            ))}
            {product.colors.length > 2 && <span>+{product.colors.length - 2}</span>}
          </span>
        </span>
      </figcaption>
    </figure>
  );
}
