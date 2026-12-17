import { ArrowUpRight } from "lucide-react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { hero } from "@/config/home";
import { Button } from "@/components/ui/button";

/**
 * Первый экран: фото на весь экран (100svh), шапка лежит поверх, поэтому секция заходит под неё.
 * Две версии снимка через <picture> (ТЗ 4.2): горизонтальная для альбомной ориентации,
 * вертикальная для портретной — телефон скачивает только её. Подписи и кнопка — по центру внизу.
 * Hero липкий: при прокрутке стоит на месте, а следующие секции наезжают на него сверху —
 * для этого они лежат в позиционированном слое с непрозрачным фоном (см. главную страницу).
 */
export function Hero() {
  // <picture> скачивает только подходящий источник; preload в <head> не годится (он один на оба)
  const common = {
    alt: hero.images.alt,
    sizes: "100vw",
    quality: 90,
    loading: "eager",
    fetchPriority: "high",
  } as const;
  const {
    props: { srcSet: desktopSrcSet },
  } = getImageProps({ ...common, ...hero.images.desktop });
  const {
    props: { srcSet: mobileSrcSet, ...imgProps },
  } = getImageProps({ ...common, ...hero.images.mobile });

  return (
    <section
      aria-labelledby="hero-title"
      className="sticky top-0 -mt-(--header-h) h-svh overflow-hidden"
    >
      <picture>
        <source
          media="(orientation: landscape)"
          srcSet={desktopSrcSet}
          width={hero.images.desktop.width}
          height={hero.images.desktop.height}
        />
        {/* getImageProps + <picture> — рекомендованный Next.js способ для art direction;
            alt приходит из getImageProps — линтер его не видит */}
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <img
          {...imgProps}
          srcSet={mobileSrcSet}
          className="hero-photo absolute inset-0 size-full object-cover"
        />
      </picture>
      <span aria-hidden className="hero-scrim absolute inset-0" />

      <div className="relative container-page flex h-full flex-col items-center justify-end pb-12 text-center text-inverse-foreground md:pb-16">
        <div className="flex flex-col items-center text-shadow-tile motion-safe:animate-fade-in">
          <h1 id="hero-title" className="text-sm font-medium tracking-caps uppercase md:text-base">
            {hero.title}
          </h1>
          <p className="mt-3 text-sm font-medium tracking-caps uppercase md:text-base">
            {hero.subtitle}
          </p>
          <Button asChild size="lg" className="mt-6 h-13 px-8 text-sm md:mt-8">
            <Link href={hero.cta.href}>
              {hero.cta.label}
              <ArrowUpRight aria-hidden strokeWidth={1.25} />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
