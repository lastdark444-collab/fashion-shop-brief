"use client";

import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFavoritesStore } from "@/stores/favorites-store";
import { useUiStore } from "@/stores/ui-store";

/**
 * Сердечко «в избранное». Контур — не в избранном, залитое — в избранном.
 * Гостю открывает окно входа; после входа товар добавится сам.
 */
export function FavoriteButton({
  productId,
  productName,
  className,
  iconClassName = "size-4",
}: {
  productId: number;
  productName: string;
  className?: string;
  iconClassName?: string;
}) {
  const active = useFavoritesStore((s) => s.ids.includes(productId));
  const toggle = useFavoritesStore((s) => s.toggle);
  const openAuth = useUiStore((s) => s.openAuth);

  const onClick = async () => {
    if ((await toggle(productId)) === "auth-required") openAuth();
  };

  return (
    <button
      type="button"
      onClick={() => void onClick()}
      aria-label={`В избранное: ${productName}`}
      aria-pressed={active}
      className={cn(
        "flex size-11 items-center justify-center text-foreground transition-opacity hover:opacity-60",
        className,
      )}
    >
      <Heart
        aria-hidden
        className={cn(iconClassName, "transition-[fill]", active && "fill-current")}
        strokeWidth={1.25}
      />
    </button>
  );
}
