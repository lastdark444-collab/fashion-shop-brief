import { brand } from "@/config/brand";
import { CATALOG_HREF } from "@/config/navigation";
import { catalogUrl } from "@/shared/lib/catalog-url";

export interface StaticImage {
  src: string;
  width: number;
  height: number;
}

/** Происхождение статичного фото (для товаров то же хранится в БД: source_url, author, license). */
export interface ImageCredit {
  source: string;
  author: string | null;
  license: string;
}

/** Первый экран: фото на весь экран, подписи и кнопка по центру внизу. */
export const hero = {
  title: `Бренд одежды ${brand.name}`,
  subtitle: "Новая коллекция",
  cta: { label: "Перейти в каталог", href: CATALOG_HREF },
  /** Две версии одного снимка (ТЗ 4.2): горизонтальная — для альбомной ориентации, вертикальная — для телефона. */
  images: {
    alt: "Девушка в светлом льняном комбинезоне и бежевом тренче сидит на каменном блоке в тёплой светлой комнате",
    desktop: { src: "/images/hero.webp", width: 1672, height: 941 },
    // Кадр 9:16 из того же снимка: модель в центре, голова левее иконок шапки
    mobile: { src: "/images/hero-portrait.webp", width: 529, height: 941 },
    credit: { source: "Предоставлено заказчиком", author: null, license: "Собственность проекта" },
  },
} satisfies {
  title: string;
  subtitle: string;
  cta: { label: string; href: string };
  images: { alt: string; desktop: StaticImage; mobile: StaticImage; credit: ImageCredit };
};

export const PRODUCT_ROW_SIZE = 4;

export const homeSections = {
  /** Опубликованные товары с отметкой «Новая коллекция», новые первыми. */
  newCollection: {
    title: "Новая коллекция",
    href: catalogUrl({ collection: "new" }),
  },
  /** Опубликованные товары системной категории home. */
  homeWear: {
    title: "Домашняя одежда",
    category: "home",
    href: catalogUrl({ category: "home" }),
  },
} as const;

export interface CategoryTileConfig {
  title: string;
  href: string;
  image: StaticImage & { alt: string };
  /** Системная категория: рядом с плиткой — её последний опубликованный товар. */
  category: "women" | "men";
}

/** Фото плиток: модели в вещах из каталога, центр кадра свободен под белый текст. */
export const categoryTiles: { women: CategoryTileConfig; men: CategoryTileConfig } = {
  women: {
    title: "Для женщин",
    href: catalogUrl({ category: "women" }),
    image: {
      src: "/images/tiles/women.webp",
      width: 1122,
      height: 1402,
      alt: "Девушка в белой рубашке оверсайз и чёрных прямых брюках у окна в светлой комнате",
    },
    category: "women",
  },
  men: {
    title: "Для мужчин",
    href: catalogUrl({ category: "men" }),
    image: {
      src: "/images/tiles/men.webp",
      width: 1122,
      height: 1402,
      alt: "Мужчина в бежевой рубашке поверх белой футболки и голубых джинсах сидит в светлой комнате",
    },
    category: "men",
  },
};
