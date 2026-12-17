import Image from "next/image";
import Link from "next/link";
import {
  ADMIN_PRODUCT_SORTS,
  PRODUCT_STATUSES,
  adminProductQuerySchema,
} from "@/shared/schemas/admin";
import { formatDate } from "@/shared/lib/format";
import { PRODUCT_STATUS_LABELS } from "@/config/admin";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { PageHeader } from "@/components/admin/page-header";
import { ProductRowActions } from "@/components/admin/product-row-actions";
import { ProductStatusBadge } from "@/components/admin/status-badges";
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

export const generateMetadata = adminMetadata("Товары");

const SORT_LABELS: Record<(typeof ADMIN_PRODUCT_SORTS)[number], string> = {
  updated: "Недавно изменённые",
  name: "По названию",
  price_asc: "Сначала дешевле",
  price_desc: "Сначала дороже",
};

/** Товары: поиск по названию, фильтры по категории и статусу, сортировка, страницы по 20. */
export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const admin = await getAdminOrNotFound();
  const parsed = adminProductQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : adminProductQuerySchema.parse({});
  const { adminProductService, adminCategoryService } = getContainer();
  const list = adminProductService.list(admin, query);
  const categories = adminCategoryService.list(admin);
  const filtered = Boolean(query.q || query.category || query.status);

  return (
    <>
      <PageHeader
        title="Товары"
        description={`Найдено: ${list.total}`}
        actions={
          <Button asChild>
            <Link href="/admin/products/new">Добавить товар</Link>
          </Button>
        }
      />
      <form
        method="get"
        className="mb-6 grid gap-2 md:grid-cols-2 xl:grid-cols-[1fr_12rem_12rem_14rem_auto]"
      >
        <label htmlFor="product-q" className="sr-only">
          Название
        </label>
        <Input id="product-q" name="q" defaultValue={query.q} placeholder="Поиск по названию" />
        <label htmlFor="product-category" className="sr-only">
          Категория
        </label>
        <NativeSelect id="product-category" name="category" defaultValue={query.category ?? ""}>
          <option value="">Все категории</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </NativeSelect>
        <label htmlFor="product-status" className="sr-only">
          Статус
        </label>
        <NativeSelect id="product-status" name="status" defaultValue={query.status ?? ""}>
          <option value="">Все статусы</option>
          {PRODUCT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {PRODUCT_STATUS_LABELS[status]}
            </option>
          ))}
        </NativeSelect>
        <label htmlFor="product-sort" className="sr-only">
          Сортировка
        </label>
        <NativeSelect id="product-sort" name="sort" defaultValue={query.sort}>
          {ADMIN_PRODUCT_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {SORT_LABELS[sort]}
            </option>
          ))}
        </NativeSelect>
        <Button type="submit" variant="outline">
          Показать
        </Button>
      </form>

      {list.items.length === 0 ? (
        <div className="flex flex-col items-start gap-4 py-8">
          <p className="text-sm text-muted-foreground">
            {filtered ? "Под эти условия товаров нет" : "Товаров пока нет"}
          </p>
          {!filtered && (
            <Button asChild size="lg">
              <Link href="/admin/products/new">Добавьте первый товар</Link>
            </Button>
          )}
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">
                <span className="sr-only">Фото</span>
              </TableHead>
              <TableHead>Название</TableHead>
              <TableHead>Категория</TableHead>
              <TableHead className="text-right">Цена</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="text-right">Остаток</TableHead>
              <TableHead>Изменён</TableHead>
              <TableHead className="text-right">Действия</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.items.map((product) => (
              <TableRow key={product.id}>
                <TableCell>
                  <div className="relative aspect-product w-10 bg-surface">
                    {product.thumbUrl && (
                      <Image
                        src={product.thumbUrl}
                        alt=""
                        fill
                        sizes="40px"
                        className="object-cover"
                      />
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <Link href={`/admin/products/${product.id}`} className="hover:underline">
                    {product.name}
                  </Link>
                </TableCell>
                <TableCell>{product.categoryName}</TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {product.price.formatted}
                </TableCell>
                <TableCell>
                  <ProductStatusBadge status={product.status} />
                </TableCell>
                <TableCell className="text-right">{product.totalStock}</TableCell>
                <TableCell className="whitespace-nowrap">{formatDate(product.updatedAt)}</TableCell>
                <TableCell>
                  <ProductRowActions product={product} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <AdminPagination
        basePath="/admin/products"
        params={{
          q: query.q,
          category: query.category ? String(query.category) : undefined,
          status: query.status,
          sort: query.sort === "updated" ? undefined : query.sort,
        }}
        page={list.page}
        pageCount={list.pageCount}
      />
    </>
  );
}
