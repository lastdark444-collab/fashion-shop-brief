import type { PaletteColorKey } from "@/config/colors";

/*
 * Демо-данные для npm run db:demo (только для разработки и визуальной проверки).
 * В npm run db:seed не входят: приёмка выполняется на пустой БД, товары добавляет администратор.
 */

export type DemoCategorySlug = "women" | "men" | "home" | "shoes" | "accessories";

export interface DemoProduct {
  slug: string;
  name: string;
  description: string;
  priceRub: number;
  category: DemoCategorySlug;
  /** Показывать в «Новой коллекции». */
  isNew?: boolean;
  colors: PaletteColorKey[];
}

/** Временные фото: серые прямоугольники 4:5. Стоят на всех местах, для которых нет готового фото. */
export const PLACEHOLDER_IMAGES = [
  "public/images/placeholders/product-1.png",
  "public/images/placeholders/product-2.png",
] as const;
export const PLACEHOLDER_LICENSE = "placeholder";

/** Происхождение фото: пишется в БД рядом с ним (source_url, author, license). */
export interface PhotoCredit {
  sourceUrl: string | null;
  author: string | null;
  license: string;
}

export const HIGGSFIELD_CREDIT: PhotoCredit = {
  sourceUrl: null,
  author: "Higgsfield",
  license: "сгенерировано в Higgsfield",
};

export interface DemoPhoto {
  /** Файл в public/images/products/<slug>/, имя по docs/photos.md: NN-<цвет>-<ракурс> */
  file: string;
  credit: PhotoCredit;
}

/**
 * Готовые фото товаров: slug → { номер снимка: фото }. Номер = номер в имени файла минус 1:
 * 0 — первый цвет спереди, 1 — первый цвет сзади, дальше остальные цвета спереди.
 * Остальные места — заглушки. db:demo прогоняет все снимки через ту же обработку, что и загрузка в админке.
 */
export const PRODUCT_PHOTOS: Partial<Record<string, Partial<Record<number, DemoPhoto>>>> = {
  "kardigan-iz-trikotazha-s-sherstyu": {
    0: { file: "01-blue-front.png", credit: HIGGSFIELD_CREDIT },
  },
  "bryuki-svobodnogo-kroya": {
    0: { file: "01-powder-front.png", credit: HIGGSFIELD_CREDIT },
  },
  "platye-midi-iz-viskozy": {
    0: { file: "01-black-front.png", credit: HIGGSFIELD_CREDIT },
  },
  "odnobortnyy-bleyzer-pryamogo-siluyeta": {
    0: { file: "01-navy-front.png", credit: HIGGSFIELD_CREDIT },
  },
  // Карточки рядом с плитками «Для женщин» / «Для мужчин» на главной
  "bryuki-klassicheskie-pryamye": {
    0: { file: "01-black-front.png", credit: HIGGSFIELD_CREDIT },
  },
  "rubashka-pryamogo-kroya-iz-hlopka": {
    0: { file: "01-beige-front.png", credit: HIGGSFIELD_CREDIT },
  },
  // Домашняя одежда — снято на моделях (как в docs/design/cards-home.png)
  "kostyum-domashniy-lyogkiy": {
    0: { file: "01-black-front.png", credit: HIGGSFIELD_CREDIT },
  },
  "kostyum-domashniy-shorty-i-futbolka": {
    0: { file: "01-beige-front.png", credit: HIGGSFIELD_CREDIT },
  },
  "nabor-domashniy-shelkovyy": {
    0: { file: "01-milk-front.png", credit: HIGGSFIELD_CREDIT },
  },
  "pizhamnye-shtany-v-kletku": {
    0: { file: "01-lightBlue-front.png", credit: HIGGSFIELD_CREDIT },
  },
};

export const DEMO_PRODUCTS: DemoProduct[] = [
  // Женщины
  {
    slug: "kardigan-iz-trikotazha-s-sherstyu",
    name: "Кардиган из трикотажа с шерстью",
    description:
      "Укороченный кардиган на пуговицах из мягкого трикотажа с добавлением шерсти. V-образный вырез, рукав с манжетой.",
    priceRub: 4999,
    category: "women",
    isNew: true,
    colors: ["blue", "black"],
  },
  {
    slug: "bryuki-svobodnogo-kroya",
    name: "Брюки свободного кроя",
    description:
      "Широкие брюки с высокой посадкой и стрелками. Плотный хлопок держит форму, длина в пол.",
    priceRub: 5999,
    category: "women",
    isNew: true,
    colors: ["powder", "milk"],
  },
  {
    slug: "platye-midi-iz-viskozy",
    name: "Платье миди из вискозы",
    description:
      "Платье прямого силуэта длины миди. Струящаяся вискоза, круглый вырез, разрез сбоку.",
    priceRub: 7499,
    category: "women",
    isNew: true,
    colors: ["black", "olive", "burgundy"],
  },
  {
    slug: "bryuki-klassicheskie-pryamye",
    name: "Брюки классические прямые",
    description:
      "Прямые брюки из костюмной ткани со средней посадкой. Застёжка на молнию и крючок, боковые карманы.",
    priceRub: 4499,
    category: "women",
    colors: ["black", "darkGrey"],
  },
  {
    slug: "rubashka-oversayz-iz-poplina",
    name: "Рубашка оверсайз из поплина",
    description:
      "Свободная рубашка из хлопкового поплина. Спущенное плечо, удлинённая спинка, накладной карман.",
    priceRub: 3999,
    category: "women",
    colors: ["white", "lightBlue"],
  },
  {
    slug: "trench-iz-hlopka",
    name: "Тренч из хлопка",
    description:
      "Двубортный тренч из плотного хлопка с водоотталкивающей пропиткой. Пояс, погоны, шлица сзади.",
    priceRub: 12999,
    category: "women",
    colors: ["beige", "black"],
  },
  {
    slug: "dzhemper-iz-merinosa",
    name: "Джемпер из мериносовой шерсти",
    description:
      "Тонкий джемпер из 100% мериносовой шерсти. Круглый вырез, рукав реглан, не колется.",
    priceRub: 5499,
    category: "women",
    colors: ["greyMelange", "milk", "brown"],
  },

  // Мужчины
  {
    slug: "odnobortnyy-bleyzer-pryamogo-siluyeta",
    name: "Однобортный блейзер прямого силуэта",
    description:
      "Блейзер на двух пуговицах из шерстяной смеси. Мягкое плечо, прорезные карманы, подкладка из вискозы.",
    priceRub: 11999,
    category: "men",
    isNew: true,
    colors: ["navy", "black", "darkGrey"],
  },
  {
    slug: "rubashka-pryamogo-kroya-iz-hlopka",
    name: "Рубашка прямого кроя из 100% хлопка",
    description:
      "Рубашка прямого кроя из плотного хлопка оксфорд. Воротник на пуговицах, нагрудный карман.",
    priceRub: 4999,
    category: "men",
    colors: ["beige", "black", "white"],
  },
  {
    slug: "futbolka-iz-plotnogo-hlopka",
    name: "Футболка из плотного хлопка",
    description:
      "Базовая футболка из хлопка плотностью 240 г/м². Прямой крой, плотный воротник, не теряет форму после стирки.",
    priceRub: 1999,
    category: "men",
    colors: ["white", "black", "greyMelange"],
  },
  {
    slug: "chinosy-zauzhennye",
    name: "Чиносы зауженные",
    description:
      "Чиносы из хлопкового твила с небольшим количеством эластана. Зауженный к низу крой, средняя посадка.",
    priceRub: 4999,
    category: "men",
    colors: ["beige", "olive"],
  },
  {
    slug: "hudi-iz-futera",
    name: "Худи из футера",
    description:
      "Худи из трёхнитки с начёсом. Капюшон с двойным слоем ткани, карман-кенгуру, широкие манжеты.",
    priceRub: 5999,
    category: "men",
    colors: ["greyMelange", "black"],
  },
  {
    slug: "palto-iz-sherstyanoy-smesi",
    name: "Пальто из шерстяной смеси",
    description:
      "Прямое пальто до середины бедра. Шерсть с полиамидом, потайная застёжка, внутренний карман.",
    priceRub: 18999,
    category: "men",
    colors: ["darkGrey", "brown"],
  },

  // Домашняя одежда
  {
    slug: "kostyum-domashniy-lyogkiy",
    name: "Костюм домашний лёгкий",
    description: "Рубашка и брюки из лёгкого сатина. Брюки на мягкой резинке, рубашка с кантом.",
    priceRub: 5299,
    category: "home",
    colors: ["black", "milk", "lightBlue"],
  },
  {
    slug: "kostyum-domashniy-shorty-i-futbolka",
    name: "Костюм домашний: шорты и футболка",
    description: "Комплект из вафельного хлопка: свободная футболка и шорты на завязках.",
    priceRub: 4599,
    category: "home",
    colors: ["beige"],
  },
  {
    slug: "nabor-domashniy-shelkovyy",
    name: "Набор домашний шёлковый",
    description:
      "Джемпер с V-образным вырезом и широкие брюки из шёлка с вискозой. Прохладный и приятный к телу.",
    priceRub: 8999,
    category: "home",
    colors: ["milk", "burgundy"],
  },
  {
    slug: "pizhamnye-shtany-v-kletku",
    name: "Пижамные штаны в клетку, трикотаж",
    description:
      "Свободные штаны из мягкого трикотажа в клетку. Резинка с кулиской, боковые карманы.",
    priceRub: 2199,
    category: "home",
    colors: ["lightBlue", "navy", "burgundy"],
  },

  // Обувь
  {
    slug: "lofery-iz-naturalnoy-kozhi",
    name: "Лоферы из натуральной кожи",
    description:
      "Классические лоферы из гладкой кожи на кожаной подкладке. Невысокий устойчивый каблук.",
    priceRub: 9999,
    category: "shoes",
    colors: ["black", "brown"],
  },
  {
    slug: "kedy-iz-zamshi",
    name: "Кеды из замши",
    description:
      "Низкие кеды из мягкой замши на резиновой подошве. Хлопковые шнурки, кожаная стелька.",
    priceRub: 6999,
    category: "shoes",
    isNew: true,
    colors: ["white", "beige"],
  },
  {
    slug: "botinki-chelsi",
    name: "Ботинки челси",
    description:
      "Челси из гладкой кожи с эластичными вставками. Подошва с протектором, петля сзади.",
    priceRub: 12499,
    category: "shoes",
    colors: ["black"],
  },
  {
    slug: "sandalii-s-remeshkami",
    name: "Сандалии с ремешками",
    description:
      "Плоские сандалии с тонкими кожаными ремешками и регулируемой пряжкой на щиколотке.",
    priceRub: 5499,
    category: "shoes",
    colors: ["black", "beige"],
  },

  // Аксессуары
  {
    slug: "sumka-iz-naturalnoy-kozhi",
    name: "Сумка из натуральной кожи",
    description:
      "Сумка-полумесяц из глянцевой кожи. Одно отделение на молнии, внутренний карман, короткая ручка.",
    priceRub: 8449,
    category: "accessories",
    isNew: true,
    colors: ["burgundy", "black"],
  },
  {
    slug: "sharf-iz-kashemira",
    name: "Шарф из кашемира",
    description: "Тонкий шарф из 100% кашемира с необработанным краем. Размер 180 × 30 см.",
    priceRub: 4999,
    category: "accessories",
    colors: ["greyMelange", "beige", "navy"],
  },
  {
    slug: "remen-kozhanyy",
    name: "Ремень кожаный",
    description: "Ремень из плотной кожи шириной 3 см с матовой металлической пряжкой.",
    priceRub: 2499,
    category: "accessories",
    colors: ["black", "brown"],
  },
];
