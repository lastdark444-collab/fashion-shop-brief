import Link from "next/link";
import { CATALOG_TITLE } from "@/config/catalog";
import { catalogUrl } from "@/shared/lib/catalog-url";
import { ShopFrame } from "@/components/layout/shop-frame";
import { Button } from "@/components/ui/button";

/**
 * 404 для всего сайта, в рамке витрины. Её же видят гость и покупатель на /admin/*:
 * админка не выдаёт, что она существует.
 */
export default function NotFound() {
  return (
    <ShopFrame>
      <div className="container-page flex flex-col items-start gap-4 py-24 md:py-32">
        <p className="text-caption tracking-caps text-muted-foreground uppercase">Ошибка 404</p>
        <h1 className="text-2xl tracking-heading uppercase md:text-3xl">Страница не найдена</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Возможно, товар сняли с продажи или в адресе опечатка.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button asChild>
            <Link href={catalogUrl()}>{CATALOG_TITLE}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">На главную</Link>
          </Button>
        </div>
      </div>
    </ShopFrame>
  );
}
