import { isAdmin } from "@/server/auth/policy";
import { getContainer } from "@/server/container";
import { orNotFound } from "@/server/http/not-found";
import { getCurrentUser } from "@/server/http/session";

/**
 * Проверка до потоковой отдачи страницы: у страницы есть loading.tsx, и notFound() внутри неё
 * отдал бы 404-разметку со статусом 200. Здесь несуществующий товар, а для не-администратора
 * и черновик или архив — настоящий HTTP 404.
 */
export default async function ProductLayout({ children, params }: LayoutProps<"/product/[slug]">) {
  const { slug } = await params;
  const admin = isAdmin(await getCurrentUser());
  orNotFound(() => getContainer().catalogService.getProduct(slug, { includeUnpublished: admin }));
  return children;
}
