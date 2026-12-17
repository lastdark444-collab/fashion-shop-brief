"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useCartStore } from "@/stores/cart-store";
import { useFavoritesStore } from "@/stores/favorites-store";
import { useUiStore } from "@/stores/ui-store";

// Окна корзины и входа (Sheet/Drawer/Dialog, формы, Zod) грузятся при первом открытии,
// а не на каждой странице — это заметно облегчает первый экран на телефоне.
const CartModal = dynamic(() => import("@/components/cart/cart-modal").then((m) => m.CartModal), {
  ssr: false,
});
const AuthModal = dynamic(() => import("@/components/auth/auth-modal").then((m) => m.AuthModal), {
  ssr: false,
});

/**
 * Клиентская часть корня: загружает корзину и избранное, держит глобальные модальные окна.
 * userId приходит из серверного layout (сессия в cookie). Когда он появляется после входа,
 * корзина сливается с гостевой, а сердечко, нажатое гостем, добавляется в избранное.
 */
export function ClientRoot({ userId }: { userId: number | null }) {
  const initCart = useCartStore((s) => s.init);
  const initFavorites = useFavoritesStore((s) => s.init);
  const cartOpened = useUiStore((s) => s.opened.cart === true);
  const authOpened = useUiStore((s) => s.opened.auth === true);

  useEffect(() => {
    const mode = userId === null ? "guest" : "user";
    void initCart(mode);
    void initFavorites(mode);
  }, [userId, initCart, initFavorites]);

  return (
    <>
      {cartOpened && <CartModal />}
      {authOpened && <AuthModal />}
    </>
  );
}
