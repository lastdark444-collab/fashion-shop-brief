import { SIZE_SETS } from "@/config/sizes";
import { paletteColor } from "@/config/colors";
import type { Db } from "@/server/db/connection";
import {
  DEMO_PRODUCTS,
  PLACEHOLDER_IMAGES,
  PLACEHOLDER_LICENSE,
  PRODUCT_PHOTOS,
} from "@/server/db/demo-data";
import type { PhotoCredit } from "@/server/db/demo-data";
import { dbTimestamp } from "@/server/lib/clock";
import type { StoredImage } from "@/server/media/product-image-store";
import type { SizeSet } from "@/config/sizes";

const MAX_IMAGES_PER_PRODUCT = 4;
const NEWEST_DATE_MS = Date.UTC(2026, 8, 1, 12);
const HOUR_MS = 60 * 60 * 1000;

/** Одно фото демо-товара: откуда взять исходник и куда его поставить. */
export interface DemoImageSlot {
  /** Уникальный ключ слота: «<slug>#<номер снимка>». */
  key: string;
  productSlug: string;
  /** Номер цвета в товаре и порядок фото внутри цвета. */
  colorIndex: number;
  sortOrder: number;
  /** Путь к исходнику относительно корня проекта. */
  source: string;
  alt: string;
  credit: PhotoCredit | null;
}

/** Детерминированные остатки 0–8: часть размеров распродана, чтобы было что отключать в UI. */
export function demoStock(productIndex: number, colorIndex: number, sizeIndex: number): number {
  return (productIndex * 7 + colorIndex * 3 + sizeIndex * 5) % 9;
}

/** Сначала новинки, чтобы сортировка «Новые» показывала их первыми. */
const ORDERED = [...DEMO_PRODUCTS].sort(
  (a, b) => Number(b.isNew ?? false) - Number(a.isNew ?? false),
);

/**
 * Фото демо-товаров, которых ещё нет в БД: у первого цвета два ракурса, у остальных по одному,
 * всего 2–4. Готовые снимки из PRODUCT_PHOTOS, на остальных местах — заглушки.
 */
export function planDemoImages(db: Db): DemoImageSlot[] {
  const exists = db.prepare<[string], { id: number }>("SELECT id FROM products WHERE slug = ?");
  return ORDERED.filter((product) => !exists.get(product.slug)).flatMap((product) => {
    const colors = product.colors.map(paletteColor);
    const shots = [
      { colorIndex: 0, sortOrder: 0, view: "вид спереди" },
      { colorIndex: 0, sortOrder: 1, view: "вид сзади" },
      ...colors.slice(1).map((_, i) => ({ colorIndex: i + 1, sortOrder: 0, view: "вид спереди" })),
    ].slice(0, MAX_IMAGES_PER_PRODUCT);

    return shots.map((shot, shotIndex): DemoImageSlot => {
      const photo = PRODUCT_PHOTOS[product.slug]?.[shotIndex];
      const color = colors[shot.colorIndex];
      return {
        key: `${product.slug}#${shotIndex}`,
        productSlug: product.slug,
        colorIndex: shot.colorIndex,
        sortOrder: shot.sortOrder,
        source: photo
          ? `public/images/products/${product.slug}/${photo.file}`
          : PLACEHOLDER_IMAGES[shotIndex % PLACEHOLDER_IMAGES.length],
        alt: `${product.name}, ${color.name.toLowerCase()}, ${shot.view}`,
        credit: photo ? photo.credit : null,
      };
    });
  });
}

/**
 * Опубликованные демо-товары с цветами, фото и остатками. Идемпотентно: товар с тем же slug
 * пропускается. Файлы фото уже записаны — `imageFor` отдаёт сохранённое фото по слоту.
 */
export function seedDemoProducts(
  db: Db,
  imageFor: (slot: DemoImageSlot) => StoredImage,
): { products: number; created: number } {
  const slotsByProduct = Map.groupBy(planDemoImages(db), (slot) => slot.productSlug);
  const categoryOf = db.prepare<[string], { id: number; size_set: SizeSet }>(
    "SELECT id, size_set FROM categories WHERE slug = ?",
  );
  const insertProduct = db.prepare<
    [string, string, string, number, number, number, string, string],
    { id: number }
  >(`
    INSERT INTO products (slug, name, description, price_kop, category_id, is_new, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'published', ?, ?)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
  `);
  const insertColor = db.prepare<[number, string, string, number], { id: number }>(
    "INSERT INTO product_colors (product_id, name, hex, sort_order) VALUES (?, ?, ?, ?) RETURNING id",
  );
  const insertImage = db.prepare<
    [number, number, string, string, number, number, number, string | null, string | null, string]
  >(`
    INSERT INTO product_images
      (product_id, color_id, file_name, alt, sort_order, width, height, source_url, author, license)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertVariant = db.prepare<[number, number, string, number]>(
    "INSERT INTO product_variants (product_id, color_id, size, stock) VALUES (?, ?, ?, ?)",
  );

  let created = 0;
  db.transaction(() => {
    ORDERED.forEach((product, productIndex) => {
      const slots = slotsByProduct.get(product.slug);
      if (!slots) return; // уже в БД
      const category = categoryOf.get(product.category);
      if (!category) throw new Error(`Нет категории ${product.category}: сначала npm run db:seed`);

      const createdAt = dbTimestamp(new Date(NEWEST_DATE_MS - productIndex * HOUR_MS));
      const inserted = insertProduct.get(
        product.slug,
        product.name,
        product.description,
        product.priceRub * 100,
        category.id,
        product.isNew ? 1 : 0,
        createdAt,
        createdAt,
      );
      if (!inserted) return;
      created++;

      const colorIds = product.colors.map((key, sortOrder) => {
        const color = paletteColor(key);
        const row = insertColor.get(inserted.id, color.name, color.hex, sortOrder);
        if (!row) throw new Error("INSERT INTO product_colors не вернул id");
        return row.id;
      });

      for (const slot of slots) {
        const image = imageFor(slot);
        insertImage.run(
          inserted.id,
          colorIds[slot.colorIndex],
          image.fileName,
          slot.alt,
          slot.sortOrder,
          image.width,
          image.height,
          slot.credit?.sourceUrl ?? null,
          slot.credit?.author ?? null,
          slot.credit?.license ?? PLACEHOLDER_LICENSE,
        );
      }

      colorIds.forEach((colorId, colorIndex) => {
        SIZE_SETS[category.size_set].forEach((size, sizeIndex) => {
          insertVariant.run(
            inserted.id,
            colorId,
            size,
            demoStock(productIndex, colorIndex, sizeIndex),
          );
        });
      });
    });
  })();

  const total = db.prepare<[], { n: number }>("SELECT COUNT(*) AS n FROM products").get()?.n ?? 0;
  return { products: total, created };
}
