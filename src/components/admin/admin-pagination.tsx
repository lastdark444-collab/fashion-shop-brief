import Link from "next/link";
import { cn } from "@/lib/utils";

/** Страницы списка ссылками: остальные параметры запроса сохраняются. */
export function AdminPagination({
  basePath,
  params,
  page,
  pageCount,
}: {
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;
  const href = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
    if (target > 1) query.set("page", String(target));
    const qs = query.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <nav aria-label="Страницы" className="mt-6 flex flex-wrap items-center gap-1">
      {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
        <Link
          key={n}
          href={href(n)}
          aria-current={n === page ? "page" : undefined}
          className={cn(
            "flex size-11 items-center justify-center rounded-sm border border-border text-sm",
            n === page
              ? "border-foreground bg-foreground text-background"
              : "hover:border-foreground",
          )}
        >
          {n}
        </Link>
      ))}
    </nav>
  );
}
