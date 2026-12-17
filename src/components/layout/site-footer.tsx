import Link from "next/link";
import type { CategoryDto } from "@/shared/dto";
import { CATALOG_TITLE } from "@/config/catalog";
import type { FooterColumn } from "@/config/footer";
import { footerContent } from "@/config/footer";
import { catalogUrl } from "@/shared/lib/catalog-url";
import { FooterWordmark } from "@/components/layout/footer-wordmark";

/**
 * Подвал: бежевый блок, 4 колонки ссылок (2×2 на телефоне) и название бренда на всю ширину.
 * «Коллекции» — только категории с опубликованными товарами; если таких нет — одна ссылка «Каталог».
 */
export function SiteFooter({ categories }: { categories: CategoryDto[] }) {
  const collections =
    categories.length > 0
      ? categories.map((c) => ({ label: c.name, href: catalogUrl({ category: c.slug }) }))
      : [{ label: CATALOG_TITLE, href: catalogUrl() }];
  const columns: FooterColumn[] = [
    footerContent.menu,
    { title: footerContent.collectionsTitle, links: collections },
    footerContent.contacts,
    footerContent.help,
  ];

  return (
    <footer id="site-footer" className="overflow-hidden bg-footer text-footer-foreground">
      <div className="container-page pt-10 md:pt-14">
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="text-caption font-medium tracking-caps uppercase">{column.title}</h2>
              <ul className="mt-3 flex flex-col text-xs">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-6 items-center text-footer-muted underline-offset-4 transition-colors hover:text-footer-foreground hover:underline focus-visible:text-footer-foreground focus-visible:outline-footer-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <FooterWordmark className="mt-12 text-footer-wordmark md:mt-20" />
      </div>
    </footer>
  );
}
