"use client";

import Image from "next/image";
import Link from "next/link";
import type { CartItemDto } from "@/shared/dto";
import { MAX_ITEM_QUANTITY } from "@/shared/lib/limits";
import { QuantityStepper } from "@/components/common/quantity-stepper";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";

const IMAGE_SIZES = "112px";

/**
 * Позиция корзины: фото слева; справа название, размер, цвет, цена, степпер и «Удалить».
 * Товар, снятый с продажи, — «Недоступно»: без степпера, не входит в сумму и заказ.
 */
export function CartLine({ item }: { item: CartItemDto }) {
  const setQuantity = useCartStore((s) => s.setQuantity);
  const remove = useCartStore((s) => s.remove);
  const error = useCartStore((s) => s.lineErrors[item.variantId]);
  const closeModal = useUiStore((s) => s.closeModal);
  const href = `/product/${item.productSlug}`;
  const max = Math.min(item.stock, MAX_ITEM_QUANTITY);

  return (
    <li className={cn("flex gap-4 py-5", !item.available && "text-muted-foreground")}>
      <Link
        href={href}
        onClick={closeModal}
        tabIndex={-1}
        aria-hidden
        className="relative aspect-product w-24 shrink-0 overflow-hidden bg-surface md:w-28"
      >
        {item.image && (
          // Ссылка-дубль названия скрыта от скринридера, поэтому alt пустой
          <Image src={item.image.url} alt="" fill sizes={IMAGE_SIZES} className="object-cover" />
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <Link
            href={href}
            onClick={closeModal}
            className="text-xs/snug font-semibold tracking-wide uppercase underline-offset-4 hover:underline"
          >
            {item.name}
          </Link>
          <p className={cn("shrink-0 text-sm", !item.available && "line-through")}>
            {item.lineTotal.formatted}
          </p>
        </div>

        <dl className="mt-3 flex flex-col gap-1 text-xs">
          <div className="flex gap-1.5">
            <dt className="text-muted-foreground">Размер:</dt>
            <dd>{item.size}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-muted-foreground">Цвет:</dt>
            <dd>{item.color.name}</dd>
          </div>
          {item.quantity > 1 && (
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">Цена:</dt>
              <dd>{item.unitPrice.formatted} за шт.</dd>
            </div>
          )}
        </dl>

        <div className="mt-2 min-h-4 text-xs" aria-live="polite">
          {!item.available ? (
            <p className="font-medium tracking-caps text-foreground uppercase">
              Недоступно — товар снят с продажи
            </p>
          ) : error ? (
            <p className="text-destructive">{error}</p>
          ) : item.stock === 0 ? (
            <p className="text-destructive">Нет в наличии — удалите из корзины</p>
          ) : item.quantity > item.stock ? (
            <p className="text-destructive">В наличии только {item.stock} шт.</p>
          ) : item.quantity >= max ? (
            <p className="text-muted-foreground">Больше нет в наличии</p>
          ) : null}
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-2">
          {item.available ? (
            <QuantityStepper
              value={item.quantity}
              max={max}
              onChange={(quantity) => void setQuantity(item.variantId, quantity)}
              label={item.name}
            />
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => void remove(item.variantId)}
            aria-label={`Удалить «${item.name}» из корзины`}
            className="min-h-11 text-xs tracking-caps uppercase underline underline-offset-4 hover:decoration-2"
          >
            Удалить
          </button>
        </div>
      </div>
    </li>
  );
}
