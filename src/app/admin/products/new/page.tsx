import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { ProductBasicForm } from "@/components/admin/product-basic-form";
import { adminMetadata, getAdminOrNotFound } from "@/server/auth/guards";
import { getContainer } from "@/server/container";

export const generateMetadata = adminMetadata("Новый товар");

/** Новый товар: сначала основное, затем на странице черновика — цвета, фото и размеры. */
export default async function NewProductPage() {
  const admin = await getAdminOrNotFound();
  const categories = getContainer().adminCategoryService.list(admin);

  return (
    <>
      <PageHeader
        title="Новый товар"
        description="После сохранения товар станет черновиком — добавьте цвета, фото и размеры, затем опубликуйте"
        actions={
          <Link
            href="/admin/products"
            className="flex min-h-11 items-center text-xs tracking-caps uppercase underline underline-offset-4"
          >
            Все товары
          </Link>
        }
      />
      <div className="max-w-3xl">
        <ProductBasicForm
          categories={categories.map(({ id, name, sizeSet }) => ({ id, name, sizeSet }))}
        />
      </div>
    </>
  );
}
