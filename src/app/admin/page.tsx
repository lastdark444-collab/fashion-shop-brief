import Link from "next/link";
import { formatDate } from "@/shared/lib/format";
import { PageHeader } from "@/components/admin/page-header";
import { OrderStatusBadge } from "@/components/admin/status-badges";
import { Button } from "@/components/ui/button";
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
import { LOW_STOCK_THRESHOLD } from "@/server/services/admin-user-service";

export const generateMetadata = adminMetadata("Дашборд");

function Stat({ label, value, href }: { label: string; value: string | number; href?: string }) {
  const content = (
    <>
      <span className="text-caption tracking-caps text-muted-foreground uppercase">{label}</span>
      <span className="mt-2 block text-2xl md:text-3xl">{value}</span>
    </>
  );
  return (
    <div className="border border-border p-4">
      {href ? (
        <Link href={href} className="block hover:underline">
          {content}
        </Link>
      ) : (
        content
      )}
    </div>
  );
}

/** Дашборд: счётчики, варианты с остатком 2 и меньше, пять последних заказов. */
export default async function DashboardPage() {
  const admin = await getAdminOrNotFound();
  const stats = getContainer().adminDashboardService.get(admin);

  if (stats.products.total === 0) {
    return (
      <>
        <PageHeader title="Дашборд" />
        <div className="flex flex-col items-start gap-4 border border-border p-6 md:p-10">
          <p className="text-base">В магазине пока нет товаров</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Всё, что увидят покупатели, добавляется здесь. Начните с первого товара: название, цена,
            цвета, фото и размеры.
          </p>
          <Button asChild size="lg">
            <Link href="/admin/products/new">Добавьте первый товар</Link>
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Дашборд" />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <Stat
          label="Опубликовано"
          value={stats.products.published}
          href="/admin/products?status=published"
        />
        <Stat label="Черновики" value={stats.products.drafts} href="/admin/products?status=draft" />
        <Stat label="Заказы сегодня" value={stats.orders.today} href="/admin/orders" />
        <Stat label="Заказов всего" value={stats.orders.total} href="/admin/orders" />
        <Stat label="Выручка" value={stats.revenue.formatted} />
        <Stat label="Пользователи" value={stats.users} href="/admin/users" />
      </div>

      <div className="mt-10 grid gap-10 xl:grid-cols-2">
        <section aria-labelledby="low-stock">
          <h2 id="low-stock" className="mb-3 text-sm tracking-heading uppercase">
            Заканчиваются (остаток {LOW_STOCK_THRESHOLD} и меньше)
          </h2>
          {stats.lowStock.length === 0 ? (
            <p className="text-sm text-muted-foreground">Всего хватает</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Товар</TableHead>
                  <TableHead>Цвет</TableHead>
                  <TableHead>Размер</TableHead>
                  <TableHead className="text-right">Остаток</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.lowStock.map((row) => (
                  <TableRow key={row.variantId}>
                    <TableCell>
                      <Link href={`/admin/products/${row.productId}`} className="hover:underline">
                        {row.productName}
                      </Link>
                    </TableCell>
                    <TableCell>{row.colorName}</TableCell>
                    <TableCell>{row.size}</TableCell>
                    <TableCell className="text-right">{row.stock}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>

        <section aria-labelledby="recent-orders">
          <h2 id="recent-orders" className="mb-3 text-sm tracking-heading uppercase">
            Последние заказы
          </h2>
          {stats.recentOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground">Заказов пока нет</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>№</TableHead>
                  <TableHead>Дата</TableHead>
                  <TableHead>Покупатель</TableHead>
                  <TableHead className="text-right">Сумма</TableHead>
                  <TableHead>Статус</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.recentOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="underline underline-offset-4"
                      >
                        {order.id}
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(order.createdAt)}
                    </TableCell>
                    <TableCell>{order.customer.email}</TableCell>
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
        </section>
      </div>
    </>
  );
}
