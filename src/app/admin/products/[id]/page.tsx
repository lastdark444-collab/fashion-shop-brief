import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/admin/page-header";
import { ProductEditor } from "@/components/admin/product-editor";
import { adminMetadata, getAdminOrNotFound } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { orNotFound } from "@/server/http/not-found";

const idSchema = z.object({ id: z.coerce.number().int().positive() });

export const generateMetadata = adminMetadata("Товар");

export default async function ProductEditPage({ params }: PageProps<"/admin/products/[id]">) {
  const admin = await getAdminOrNotFound();
  const parsed = idSchema.safeParse(await params);
  if (!parsed.success) notFound();
  const { adminProductService, adminCategoryService } = getContainer();
  const product = orNotFound(() => adminProductService.get(admin, parsed.data.id));
  const categories = adminCategoryService.list(admin);

  return (
    <>
      <PageHeader
        title={product.name}
        actions={
          <Link
            href="/admin/products"
            className="flex min-h-11 items-center text-xs tracking-caps uppercase underline underline-offset-4"
          >
            Все товары
          </Link>
        }
      />
      {/* key — чтобы после перехода на другой товар состояние блоков не переносилось */}
      <ProductEditor
        key={product.id}
        initial={product}
        categories={categories.map(({ id, name, sizeSet }) => ({ id, name, sizeSet }))}
      />
    </>
  );
}
