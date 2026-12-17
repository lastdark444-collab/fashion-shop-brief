import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { brand } from "@/config/brand";
import { about } from "@/config/about";
import { catalogUrl } from "@/shared/lib/catalog-url";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: about.title, description: about.lead };

/** «О бренде»: одно фото и короткий текст. */
export default function AboutPage() {
  return (
    <div className="container-page pt-4 pb-16 md:pt-8 md:pb-24">
      <Breadcrumbs items={[{ label: "Главная", href: "/" }, { label: about.title }]} />

      <div className="mt-6 md:mt-10 md:grid md:grid-cols-2 md:items-center md:gap-10 lg:gap-16">
        <div className="relative -mx-(--gutter) aspect-product overflow-hidden bg-hero md:mx-0">
          <Image
            src={about.image.src}
            alt={about.image.alt}
            fill
            preload
            // Светлый студийный фон: при 75 видны блоки сжатия (как на hero)
            quality={90}
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
            style={{ objectPosition: about.image.objectPosition }}
          />
        </div>

        <div className="mt-8 max-w-lg md:mt-0">
          <p className="text-caption tracking-caps text-muted-foreground uppercase">
            {about.title} · {brand.eyebrow}
          </p>
          <h1 className="mt-3 text-display font-medium tracking-display md:text-display-wide">
            {brand.name}
          </h1>
          <p className="mt-6 text-lg/snug md:text-xl/snug">{about.lead}</p>
          <div className="mt-4 flex flex-col gap-4 text-sm/relaxed text-foreground md:text-base/relaxed">
            {about.paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
          <Button asChild size="lg" className="mt-8">
            <Link href={catalogUrl()}>Перейти в каталог</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
