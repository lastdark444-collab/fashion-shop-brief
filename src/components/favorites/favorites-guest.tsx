"use client";

import { useEffect } from "react";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { useUiStore } from "@/stores/ui-store";

/** Избранное у гостя: сразу открывается окно входа (ТЗ, 4.1); после входа страница обновится. */
export function FavoritesGuest() {
  const openAuth = useUiStore((s) => s.openAuth);

  useEffect(() => {
    openAuth();
  }, [openAuth]);

  return (
    <EmptyState
      title="Войдите, чтобы увидеть избранное"
      text="Избранное хранится в аккаунте и доступно с любого устройства."
      action={<Button onClick={() => openAuth()}>Войти</Button>}
    />
  );
}
