import { PageHeader } from "@/components/admin/page-header";
import { CategoriesManager } from "@/components/admin/categories-manager";
import { adminMetadata, getAdminOrNotFound } from "@/server/auth/guards";
import { getContainer } from "@/server/container";

export const generateMetadata = adminMetadata("Категории");

export default async function CategoriesPage() {
  const admin = await getAdminOrNotFound();
  const categories = getContainer().adminCategoryService.list(admin);

  return (
    <>
      <PageHeader
        title="Категории"
        description="Женщины, Мужчины и Домашняя одежда — системные: их нельзя удалить и сменить адрес"
      />
      <CategoriesManager categories={categories} />
    </>
  );
}
