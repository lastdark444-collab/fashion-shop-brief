"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import type { AdminProductListItemDto } from "@/shared/dto";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

const smallLink =
  "flex min-h-11 items-center px-1 text-xs tracking-caps whitespace-nowrap uppercase underline underline-offset-4 hover:decoration-2 disabled:opacity-40";

/** Быстрые действия в строке: изменить, опубликовать / снять, в архив. */
export function ProductRowActions({ product }: { product: AdminProductListItemDto }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const run = async (request: () => Promise<unknown>, success: string) => {
    setPending(true);
    try {
      await request();
      toast.success(success);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(false);
    }
  };

  const base = `/api/admin/products/${product.id}`;

  return (
    <div className="flex flex-wrap justify-end gap-x-3">
      <Link href={`/admin/products/${product.id}`} className={smallLink}>
        Изменить
      </Link>
      {product.status === "draft" && (
        <Button
          variant="link"
          className={cn(smallLink, "h-auto")}
          disabled={pending}
          onClick={() =>
            void run(() => api(`${base}/publish`, { method: "POST" }), "Товар опубликован")
          }
        >
          Опубликовать
        </Button>
      )}
      {product.status === "published" && (
        <Button
          variant="link"
          className={cn(smallLink, "h-auto")}
          disabled={pending}
          onClick={() =>
            void run(() => api(`${base}/unpublish`, { method: "POST" }), "Снят с публикации")
          }
        >
          Снять
        </Button>
      )}
      {product.status !== "archived" ? (
        <Button
          variant="link"
          className={cn(smallLink, "h-auto")}
          disabled={pending}
          onClick={() =>
            void run(
              () => api(base, { method: "PATCH", body: { status: "archived" } }),
              "Товар в архиве",
            )
          }
        >
          В архив
        </Button>
      ) : (
        <Button
          variant="link"
          className={cn(smallLink, "h-auto")}
          disabled={pending}
          onClick={() =>
            void run(() => api(`${base}/unpublish`, { method: "POST" }), "Возвращён в черновики")
          }
        >
          В черновик
        </Button>
      )}
    </div>
  );
}
