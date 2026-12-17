"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Совпадает ли media query. На сервере — false. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Брейкпоинт md из Tailwind: с него корзина — панель справа, а не bottom sheet. */
export const DESKTOP_QUERY = "(min-width: 48rem)";
