"use client";

import { CartContent } from "@/components/cart/cart-content";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { useUiStore } from "@/stores/ui-store";

const DESCRIPTION = "Товары в корзине и итоговая сумма";

/** Фокус при открытии — на само окно (скринридер прочтёт заголовок), а не на «Закрыть». */
const focusDialog = (event: Event) => {
  event.preventDefault();
  (event.currentTarget as HTMLElement | null)?.focus();
};

/** Корзина: на десктопе панель справа (Sheet), на телефоне bottom sheet (Drawer). */
export function CartModal() {
  const open = useUiStore((s) => s.modal === "cart");
  const setModalOpen = useUiStore((s) => s.setModalOpen);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const onOpenChange = (next: boolean) => setModalOpen("cart", next);

  if (desktop) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          showCloseButton={false}
          onOpenAutoFocus={focusDialog}
          className="gap-0 outline-none data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        >
          <SheetDescription className="sr-only">{DESCRIPTION}</SheetDescription>
          <CartContent Title={SheetTitle} />
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        onOpenAutoFocus={focusDialog}
        className="h-drawer outline-none data-[vaul-drawer-direction=bottom]:max-h-drawer"
      >
        <DrawerDescription className="sr-only">{DESCRIPTION}</DrawerDescription>
        <CartContent Title={DrawerTitle} />
      </DrawerContent>
    </Drawer>
  );
}
