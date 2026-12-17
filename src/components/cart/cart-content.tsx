"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import { catalogUrl } from "@/shared/lib/catalog-url";
import { CartLine } from "@/components/cart/cart-line";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";

const PADDING_X = "px-4 md:px-6";

/** Заголовок окна: SheetTitle или DrawerTitle — чтобы окно было правильно подписано. */
type TitleComponent = ComponentType<{ className?: string; children: ReactNode }>;

/**
 * Содержимое корзины по референсу cart.png в светлой теме:
 * «Корзина [N]» и «Закрыть ×», прокручиваемый список, закреплённый блок «Итого / Оплатить».
 */
export function CartContent({ Title }: { Title: TitleComponent }) {
  const { cart, status, error, mode, refresh } = useCartStore(
    useShallow((s) => ({
      cart: s.cart,
      status: s.status,
      error: s.error,
      mode: s.mode,
      refresh: s.refresh,
    })),
  );
  const placeOrder = useCartStore((s) => s.checkout);
  const closeModal = useUiStore((s) => s.closeModal);
  const openAuth = useUiStore((s) => s.openAuth);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const isEmpty = cart.items.length === 0;
  const isLoading = (status === "idle" || status === "loading") && isEmpty;

  const checkout = async () => {
    // Гость сначала входит, после входа окно корзины откроется снова (ТЗ, 4.5)
    if (mode === "guest") {
      openAuth({ returnTo: "cart" });
      return;
    }
    setPaying(true);
    setPayError(null);
    const result = await placeOrder();
    if (result.ok) {
      // Полный переход, как редирект после оплаты: страница «Спасибо» загружается с нуля
      // (корзина приходит с сервера уже пустой), без скачка общего подвала при SPA-переходе.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- полная загрузка нужна намеренно (см. выше)
      window.location.assign(`/order/${result.orderId}/success`);
    } else {
      setPayError(result.message);
      setPaying(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={`flex shrink-0 items-start justify-between gap-4 pt-4 pb-3 md:pt-6 ${PADDING_X}`}
      >
        <Title className="text-2xl/none font-medium uppercase md:text-3xl/none">
          Корзина
          <sup className="ml-1 align-super text-xs font-normal">[{cart.count}]</sup>
        </Title>
        <button
          type="button"
          onClick={closeModal}
          className="-mt-2 -mr-2 flex min-h-11 items-center gap-1.5 px-2 text-xs tracking-caps uppercase hover:opacity-60"
        >
          Закрыть
          <X aria-hidden className="size-4" strokeWidth={1.25} />
        </button>
      </div>

      <div className={`min-h-0 flex-1 overflow-y-auto border-t border-border ${PADDING_X}`}>
        {error && !isEmpty && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        )}
        {cart.notice && (
          <p role="status" className="mt-4 border-l-2 border-foreground pl-3 text-sm">
            {cart.notice}
          </p>
        )}

        {isLoading ? (
          <div role="status" aria-label="Загружаем корзину" className="flex flex-col gap-5 py-5">
            {[0, 1].map((i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="aspect-product w-24 rounded-none bg-surface md:w-28" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4 rounded-none" />
                  <Skeleton className="h-3 w-1/3 rounded-none" />
                </div>
              </div>
            ))}
          </div>
        ) : status === "error" && isEmpty ? (
          <EmptyState
            bordered={false}
            title="Не удалось загрузить корзину"
            text={error ?? "Проверьте соединение и попробуйте ещё раз."}
            action={
              <Button variant="outline" onClick={() => void refresh()}>
                Повторить
              </Button>
            }
          />
        ) : isEmpty ? (
          <EmptyState
            bordered={false}
            title="Корзина пуста"
            text="Загляните в каталог — добавленные товары появятся здесь."
            action={
              <Button asChild variant="outline">
                <Link href={catalogUrl()} onClick={closeModal}>
                  Перейти в каталог
                </Link>
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {cart.items.map((item) => (
              <CartLine key={item.variantId} item={item} />
            ))}
          </ul>
        )}
      </div>

      {!isEmpty && (
        <div className={`shrink-0 border-t border-border pt-4 pb-safe md:pb-6 ${PADDING_X}`}>
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm font-semibold tracking-caps uppercase">Итого</span>
            <span className="text-base font-semibold" aria-live="polite">
              {cart.subtotal.formatted}
            </span>
          </div>
          <p className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">
            Налоги и доставка рассчитываются при оформлении
          </p>
          {payError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {payError}
            </p>
          )}
          <Button
            size="lg"
            className="mt-4 w-full"
            onClick={() => void checkout()}
            disabled={paying || cart.count === 0}
            aria-busy={paying}
          >
            {paying ? "Оплачиваем…" : "Оплатить"}
          </Button>
        </div>
      )}
    </div>
  );
}
