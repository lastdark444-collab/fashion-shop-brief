import Link from "next/link";
import type { CatalogState } from "@/shared/lib/catalog-url";
import { catalogUrl } from "@/shared/lib/catalog-url";
import { cn } from "@/lib/utils";

const itemClass = "flex min-h-11 min-w-11 items-center justify-center px-2 text-sm";

/** Постраничная навигация обычными ссылками: работает и без JS, и по «Назад» в браузере. */
export function Pagination({ state, pageCount }: { state: CatalogState; pageCount: number }) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1);
  const href = (page: number) => catalogUrl({ ...state, page });

  return (
    <nav aria-label="Страницы каталога" className="mt-12 flex justify-center">
      <ul className="flex items-center gap-1">
        {state.page > 1 && (
          <li>
            <Link
              href={href(state.page - 1)}
              className={cn(itemClass, "underline-offset-4 hover:underline")}
            >
              Назад
            </Link>
          </li>
        )}
        {pages.map((page) => (
          <li key={page}>
            <Link
              href={href(page)}
              aria-current={page === state.page ? "page" : undefined}
              aria-label={`Страница ${page}`}
              className={cn(
                itemClass,
                "rounded-sm",
                page === state.page ? "bg-foreground text-background" : "hover:bg-muted",
              )}
            >
              {page}
            </Link>
          </li>
        ))}
        {state.page < pageCount && (
          <li>
            <Link
              href={href(state.page + 1)}
              className={cn(itemClass, "underline-offset-4 hover:underline")}
            >
              Дальше
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
