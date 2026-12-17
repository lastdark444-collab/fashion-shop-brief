"use client";

import { useId, useState } from "react";
import type { ProductDetailDto } from "@/shared/dto";
import { LOW_STOCK_THRESHOLD } from "@/config/catalog";
import { OptionChip, Swatch } from "@/components/common/option-chip";
import { FavoriteButton } from "@/components/product/favorite-button";
import { ProductGallery } from "@/components/product/product-gallery";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";

const SIZE_REQUIRED = "Выберите размер";

function firstAvailableColorId(product: ProductDetailDto): number | undefined {
  const available = product.colors.find((color) =>
    product.variants.some((v) => v.colorId === color.id && v.available),
  );
  return (available ?? product.colors[0])?.id;
}

function firstImageOfColor(product: ProductDetailDto, colorId: number | undefined): number {
  const index = product.images.findIndex((image) => image.colorId === colorId);
  return Math.max(0, index);
}

/**
 * Страница товара целиком: галерея + выбор цвета и размера плашками.
 * Размеры, которых нет в выбранном цвете, отключены.
 */
export function ProductView({ product }: { product: ProductDetailDto }) {
  const ids = useId();
  const addToCartStore = useCartStore((s) => s.add);
  const openModal = useUiStore((s) => s.openModal);
  const [adding, setAdding] = useState(false);
  const [colorId, setColorId] = useState(() => firstAvailableColorId(product));
  // У аксессуаров единственный размер — он выбран сразу.
  const [size, setSize] = useState<string | null>(() =>
    product.sizes.length === 1 ? product.sizes[0] : null,
  );
  const [imageIndex, setImageIndex] = useState(() => firstImageOfColor(product, colorId));
  const [error, setError] = useState<string | null>(null);

  const color = product.colors.find((c) => c.id === colorId);
  const variantsOfColor = product.variants.filter((v) => v.colorId === colorId);
  const variantFor = (s: string) => variantsOfColor.find((v) => v.size === s);
  const selected = size ? variantFor(size) : undefined;
  const colorInStock = variantsOfColor.some((v) => v.available);

  const selectColor = (id: number) => {
    setColorId(id);
    setImageIndex(firstImageOfColor(product, id));
    // Размер, которого нет в новом цвете, снимаем
    const stillAvailable = product.variants.some(
      (v) => v.colorId === id && v.size === size && v.available,
    );
    if (!stillAvailable && product.sizes.length > 1) setSize(null);
  };

  const selectSize = (value: string) => {
    setSize(value);
    setError(null);
  };

  /** Кладём выбранный вариант в корзину и открываем её; при нехватке остатка — сообщение. */
  const addToCart = async () => {
    if (!selected?.available) {
      setError(SIZE_REQUIRED);
      return;
    }
    setAdding(true);
    const result = await addToCartStore(selected.id);
    setAdding(false);
    if (result.ok) openModal("cart");
    else setError(result.message);
  };

  return (
    <div className="lg:grid lg:grid-cols-12 lg:gap-10 xl:gap-16">
      <div className="-mx-(--gutter) md:mx-0 lg:col-span-7">
        <ProductGallery images={product.images} index={imageIndex} onIndexChange={setImageIndex} />
      </div>

      <div className="mt-6 lg:col-span-5 lg:mt-0">
        <div className="lg:sticky lg:top-below-header">
          <h1 className="text-lg tracking-heading uppercase md:text-xl">{product.name}</h1>
          <p className="mt-2 text-base">{product.price.formatted}</p>

          {product.colors.length > 0 && (
            <fieldset className="mt-8">
              <legend className="text-xs tracking-caps uppercase">
                Цвет:{" "}
                <span className="tracking-normal text-muted-foreground normal-case">
                  {color?.name}
                </span>
              </legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <OptionChip
                    key={c.id}
                    type="radio"
                    name={`${ids}-color`}
                    value={String(c.id)}
                    checked={c.id === colorId}
                    onChange={() => selectColor(c.id)}
                    selectedStyle="outline"
                  >
                    <Swatch hex={c.hex} />
                    {c.name}
                  </OptionChip>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset className="mt-6" aria-describedby={error ? `${ids}-error` : undefined}>
            <legend className="text-xs tracking-caps uppercase">Размер</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {product.sizes.map((s) => {
                const variant = variantFor(s);
                const available = variant?.available ?? false;
                return (
                  <OptionChip
                    key={s}
                    type="radio"
                    name={`${ids}-size`}
                    value={s}
                    checked={size === s}
                    disabled={!available}
                    onChange={() => selectSize(s)}
                    className="min-w-14"
                  >
                    {s}
                    {!available && <span className="sr-only">, нет в наличии</span>}
                  </OptionChip>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-3 min-h-5 text-sm" aria-live="polite">
            {error ? (
              <p id={`${ids}-error`} className="text-destructive">
                {error}
              </p>
            ) : selected && selected.stock <= LOW_STOCK_THRESHOLD ? (
              <p className="text-muted-foreground">Осталось {selected.stock} шт.</p>
            ) : null}
          </div>

          <div className="mt-4 flex gap-2">
            <Button
              size="lg"
              className="flex-1"
              onClick={() => void addToCart()}
              disabled={!colorInStock || adding}
              aria-busy={adding}
            >
              {!colorInStock ? "Нет в наличии" : adding ? "Добавляем…" : "В корзину"}
            </Button>
            <FavoriteButton
              productId={product.id}
              productName={product.name}
              className="size-12 rounded-sm border border-foreground hover:bg-muted hover:opacity-100"
              iconClassName="size-5"
            />
          </div>

          <section
            className="mt-10 border-t border-border pt-6"
            aria-labelledby={`${ids}-description`}
          >
            <h2 id={`${ids}-description`} className="text-xs tracking-caps uppercase">
              Описание
            </h2>
            <p className="mt-3 text-sm/relaxed">{product.description}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
