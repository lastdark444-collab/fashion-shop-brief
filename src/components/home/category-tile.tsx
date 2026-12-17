import Image from "next/image";
import Link from "next/link";
import type { CategoryTileConfig } from "@/config/home";
import { textLinkClass } from "@/components/common/text-link";
import { cn } from "@/lib/utils";

/** Плитка категории: фото на всю ячейку, по центру белый заголовок и «Перейти в каталог». */
export function CategoryTile({
  tile,
  className,
}: {
  tile: CategoryTileConfig;
  className?: string;
}) {
  return (
    <Link
      href={tile.href}
      className={cn("group relative block aspect-tile overflow-hidden bg-surface", className)}
    >
      <Image
        src={tile.image.src}
        alt={tile.image.alt}
        fill
        sizes="(min-width: 768px) 50vw, 100vw"
        className="object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-103"
      />
      {/* Лёгкое затемнение держит контраст белого текста не ниже AA, тень — там, где текст заходит на модель */}
      <span aria-hidden className="absolute inset-0 bg-scrim" />
      <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-inverse-foreground text-shadow-tile">
        <span className="text-base tracking-caps uppercase md:text-xl">{tile.title}</span>
        <span className={textLinkClass}>Перейти в каталог</span>
      </span>
    </Link>
  );
}
