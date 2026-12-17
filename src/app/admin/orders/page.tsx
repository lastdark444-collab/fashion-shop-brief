import Link from "next/link";
import { adminOrderQuerySchema } from "@/shared/schemas/admin";
import { formatDate } from "@/shared/lib/format";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/config/order-status";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { PageHeader } from "@/components/admin/page-header";
import { OrderStatusBadge } from "@/components/admin/status-badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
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

export const generateMetadata = adminMetadata("Заказы");

/** Заказы: фильтр по статусу, поиск по номеру и почте, страницы по 20. */
export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const admin = await getAdminOrNotFound();
  const parsed = adminOrderQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : adminOrderQuerySchema.parse({});
  const list = getContainer().adminOrderService.list(admin, query);

  return (
    <>
      <PageHeader title="Заказы" description={`Найдено: ${list.total}`} />
      <form method="get" className="mb-6 grid gap-2 md:grid-cols-[1fr_14rem_auto]">
        <label className="sr-only" htmlFor="order-q">
          Номер заказа или почта
        </label>
        <Input id="order-q" name="q" defaultValue={query.q} placeholder="Номер заказа или почта" />
        <label className="sr-only" htmlFor="order-status">
          Статус
        </label>
        <NativeSelect id="order-status" name="status" defaultValue={query.status ?? ""}>
          <option value="">Все статусы</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {ORDER_STATUS_LABELS[status]}
            </option>
          ))}
        </NativeSelect>
        <Button type="submit" variant="outline">
          Найти
        </Button>
      </form>

      {list.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {query.q || query.status ? "Ничего не найдено" : "Заказов пока нет"}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>№</TableHead>
              <TableHead>Дата</TableHead>
              <TableHead>Покупатель</TableHead>
              <TableHead className="text-right">Позиций</TableHead>
              <TableHead className="text-right">Сумма</TableHead>
              <TableHead>Статус</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.items.map((order) => (
              <TableRow key={order.id}>
                <TableCell>
                  <Link href={`/admin/orders/${order.id}`} className="underline underline-offset-4">
                    {order.id}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-nowrap">{formatDate(order.createdAt)}</TableCell>
                <TableCell>
                  <span className="block">{order.customer.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {order.customer.email}
                  </span>
                </TableCell>
                <TableCell className="text-right">{order.itemCount}</TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {order.total.formatted}
                </TableCell>
                <TableCell>
                  <OrderStatusBadge status={order.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <AdminPagination
        basePath="/admin/orders"
        params={{ q: query.q, status: query.status }}
        page={list.page}
        pageCount={list.pageCount}
      />
    </>
  );
}
