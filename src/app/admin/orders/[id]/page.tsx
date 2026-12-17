import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { formatDate } from "@/shared/lib/format";
import { OrderStatusActions } from "@/components/admin/order-status-actions";
import { PageHeader } from "@/components/admin/page-header";
import { OrderStatusBadge } from "@/components/admin/status-badges";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { adminMetadata, getAdminOrNotFound } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { orNotFound } from "@/server/http/not-found";

const idSchema = z.object({ id: z.coerce.number().int().positive() });

export const generateMetadata = adminMetadata("Заказ");

/** Заказ: покупатель, позиции по данным на момент покупки, сумма, смена статуса. */
export default async function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const admin = await getAdminOrNotFound();
  const parsed = idSchema.safeParse(await params);
  if (!parsed.success) notFound();
  const order = orNotFound(() => getContainer().adminOrderService.get(admin, parsed.data.id));

  return (
    <>
      <PageHeader
        title={`Заказ № ${order.id}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            от {formatDate(order.createdAt)} <OrderStatusBadge status={order.status} />
          </span>
        }
        actions={
          <Link
            href="/admin/orders"
            className="flex min-h-11 items-center text-xs tracking-caps uppercase underline underline-offset-4"
          >
            Все заказы
          </Link>
        }
      />

      <section aria-labelledby="customer" className="mb-8">
        <h2 id="customer" className="mb-2 text-sm tracking-heading uppercase">
          Покупатель
        </h2>
        <p className="text-sm">{order.customer.name}</p>
        <p className="text-sm text-muted-foreground">{order.customer.email}</p>
      </section>

      <section aria-labelledby="items">
        <h2 id="items" className="mb-2 text-sm tracking-heading uppercase">
          Позиции
        </h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Товар</TableHead>
              <TableHead>Цвет</TableHead>
              <TableHead>Размер</TableHead>
              <TableHead className="text-right">Кол-во</TableHead>
              <TableHead className="text-right">Цена</TableHead>
              <TableHead className="text-right">Сумма</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {order.items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="relative aspect-product w-10 shrink-0 bg-surface">
                      {item.thumbUrl && (
                        <Image
                          src={item.thumbUrl}
                          alt=""
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      )}
                    </div>
                    <Link href={`/admin/products/${item.productId}`} className="hover:underline">
                      {item.name}
                    </Link>
                  </div>
                </TableCell>
                <TableCell>{item.color}</TableCell>
                <TableCell>{item.size}</TableCell>
                <TableCell className="text-right">{item.quantity}</TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {item.unitPrice.formatted}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {item.lineTotal.formatted}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="mt-4 flex items-baseline justify-between border-t border-foreground pt-4">
          <span className="text-sm tracking-caps uppercase">Итого</span>
          <span className="text-lg">{order.total.formatted}</span>
        </div>
      </section>

      <section aria-labelledby="status" className="mt-10">
        <h2 id="status" className="mb-3 text-sm tracking-heading uppercase">
          Статус
        </h2>
        <OrderStatusActions orderId={order.id} transitions={order.allowedTransitions} />
      </section>
    </>
  );
}
