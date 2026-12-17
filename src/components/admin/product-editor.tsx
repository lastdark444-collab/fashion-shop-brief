"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import type { AdminProductDto } from "@/shared/dto";
import { formatDate } from "@/shared/lib/format";
import { CardPreview } from "@/components/admin/card-preview";
import { ColorsEditor } from "@/components/admin/colors-editor";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { ProductBasicForm } from "@/components/admin/product-basic-form";
import type { CategoryOption } from "@/components/admin/product-basic-form";
import { ProductStatusBadge } from "@/components/admin/status-badges";
import { StockGrid } from "@/components/admin/stock-grid";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-foreground pt-5">
      <h2 id={id} className="mb-5 text-sm tracking-heading uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * Форма товара (ТЗ 4.7): одна страница, три блока — «Основное», «Цвета и фото»,
 * «Размеры и остатки». Справа — статус, чек-лист готовности к публикации и превью карточки.
 */
export function ProductEditor({
  initial,
  categories,
}: {
  initial: AdminProductDto;
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const [product, setProduct] = useState(initial);
  const [pending, setPending] = useState(false);
  const base = `/api/admin/products/${product.id}`;

  const statusAction = async (request: () => Promise<AdminProductDto>, success: string) => {
    setPending(true);
    try {
      setProduct(await request());
      toast.success(success);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(false);
    }
  };

  const remove = async () => {
    setPending(true);
    try {
      await api(base, { method: "DELETE" });
      toast.success(`«${product.name}» удалён`);
      router.push("/admin/products");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
      setPending(false);
    }
  };

  const { readiness } = product;

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="grid min-w-0 gap-10">
        <Block id="basic" title="Основное">
          <ProductBasicForm categories={categories} product={product} onSaved={setProduct} />
        </Block>
        <Block id="colors" title="Цвета и фото">
          <ColorsEditor product={product} onChange={setProduct} />
        </Block>
        <Block id="stock" title="Размеры и остатки">
          <StockGrid product={product} onChange={setProduct} />
        </Block>
      </div>

      <aside className="grid content-start gap-6 xl:sticky xl:top-8">
        <div className="border border-border p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption tracking-caps uppercase">Статус</span>
            <ProductStatusBadge status={product.status} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Изменён {formatDate(product.updatedAt)}
          </p>

          <div className="mt-4 grid gap-2">
            {product.status !== "published" && (
              <Button
                disabled={pending || !readiness.ready}
                onClick={() =>
                  void statusAction(
                    () => api<AdminProductDto>(`${base}/publish`, { method: "POST" }),
                    "Товар опубликован",
                  )
                }
              >
                Опубликовать
              </Button>
            )}
            {product.status === "published" && (
              <Button
                variant="outline"
                disabled={pending}
                onClick={() =>
                  void statusAction(
                    () => api<AdminProductDto>(`${base}/unpublish`, { method: "POST" }),
                    "Снят с публикации",
                  )
                }
              >
                Снять с публикации
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/product/${product.slug}?preview=1`} target="_blank">
                Предпросмотр
              </Link>
            </Button>
            {product.status === "archived" ? (
              <Button
                variant="outline"
                disabled={pending}
                onClick={() =>
                  void statusAction(
                    () => api<AdminProductDto>(`${base}/unpublish`, { method: "POST" }),
                    "Возвращён в черновики",
                  )
                }
              >
                Вернуть в черновик
              </Button>
            ) : (
              <ConfirmButton
                title="Отправить в архив?"
                description="Товар пропадёт с сайта и из доступного в корзинах, но останется в истории заказов. Вернуть можно в любой момент."
                confirmLabel="В архив"
                disabled={pending}
                onConfirm={() =>
                  statusAction(
                    () =>
                      api<AdminProductDto>(base, { method: "PATCH", body: { status: "archived" } }),
                    "Товар в архиве",
                  )
                }
              >
                В архив
              </ConfirmButton>
            )}
            {product.hasOrders ? (
              <p className="text-xs text-muted-foreground">
                Товар есть в заказах: удалить нельзя, только архивировать.
              </p>
            ) : (
              <ConfirmButton
                variant="ghost"
                title={`Удалить «${product.name}»?`}
                description="Товар и все его фото удалятся без возможности восстановления."
                confirmLabel="Удалить навсегда"
                disabled={pending}
                onConfirm={remove}
              >
                Удалить товар
              </ConfirmButton>
            )}
          </div>
        </div>

        {product.status !== "published" && (
          <div className="border border-border p-4">
            <h2 className="text-caption tracking-caps uppercase">Готовность к публикации</h2>
            <ul className="mt-3 grid gap-1.5 text-sm">
              {readiness.items.map((item) => (
                <li key={item.key} className="flex items-start gap-2">
                  {item.done ? (
                    <Check aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
                  ) : (
                    <X
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                      strokeWidth={1.5}
                    />
                  )}
                  <span className={item.done ? undefined : "text-muted-foreground"}>
                    <span className="sr-only">{item.done ? "Готово: " : "Не хватает: "}</span>
                    {item.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h2 className="mb-3 text-caption tracking-caps uppercase">На карточке</h2>
          <CardPreview product={product} />
        </div>
      </aside>
    </div>
  );
}
