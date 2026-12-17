import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { orderIdSchema } from "@/shared/schemas/orders";
import { catalogUrl } from "@/shared/lib/catalog-url";
import { formatDate, formatProductCount } from "@/shared/lib/format";
import { ORDER_STATUS_LABELS } from "@/config/order-status";
import { Button } from "@/components/ui/button";
import { getContainer } from "@/server/container";
import { orNotFound } from "@/server/http/not-found";
import { getCurrentUser } from "@/server/http/session";

export const metadata: Metadata = { title: "Спасибо за заказ" };

/** «Спасибо за заказ». Заказ виден только своему владельцу, чужой — как несуществующий. */
export default async function OrderSuccessPage({ params }: PageProps<"/order/[id]/success">) {
  const parsed = orderIdSchema.safeParse(await params);
  const user = await getCurrentUser();
  if (!parsed.success || !user) notFound();
  const order = orNotFound(() => getContainer().orderService.getOrder(user.id, parsed.data.id));
  const count = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="container-page pt-10 pb-16 md:pt-16 md:pb-24">
      <div className="max-w-3xl">
        <p className="text-caption tracking-caps text-muted-foreground uppercase">
          Заказ № {order.id} · {ORDER_STATUS_LABELS[order.status].toLowerCase()}
        </p>
        <h1 className="mt-3 text-2xl tracking-heading uppercase md:text-4xl">Спасибо за заказ</h1>
        <p className="mt-4 max-w-xl text-sm/relaxed md:text-base/relaxed">
          Оплата прошла, заказ от {formatDate(order.createdAt)} передан в сборку. Состав и сумма —
          ниже.
        </p>

        <section aria-labelledby="order-items" className="mt-10 border-t border-border">
          <h2 id="order-items" className="sr-only">
            Состав заказа
          </h2>
          <ul className="divide-y divide-border">
            {order.items.map((item) => (
              <li key={item.id} className="flex gap-4 py-5">
                <div className="relative aspect-product w-20 shrink-0 bg-surface">
                  {item.image && (
                    <Image
                      src={item.image.url}
                      alt={item.image.alt}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/product/${item.productSlug}`}
                      className="text-xs/snug font-semibold tracking-wide uppercase underline-offset-4 hover:underline"
                    >
                      {item.name}
                    </Link>
                    <span className="shrink-0">{item.lineTotal.formatted}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {item.size} · {item.colorName} · {item.quantity} × {item.unitPrice.formatted}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between gap-4 border-t border-foreground pt-4">
            <span className="text-sm font-semibold tracking-caps uppercase">
              Итого · {formatProductCount(count)}
            </span>
            <span className="text-lg font-semibold">{order.total.formatted}</span>
          </div>
        </section>

        <div className="mt-10 flex flex-wrap gap-2">
          <Button asChild size="lg">
            <Link href={catalogUrl()}>Продолжить покупки</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/">На главную</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
