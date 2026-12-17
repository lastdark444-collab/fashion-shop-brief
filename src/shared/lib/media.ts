/**
 * Пути к загруженным фото товаров. В БД — только имя оригинала (UUID.webp), остальное строит код:
 * UPLOAD_DIR/products/<uuid>.webp (до 2400 px), <uuid>-800.webp (карточка), <uuid>-200.webp (миниатюра).
 * Раздаёт их маршрут GET /media/[...path].
 */
export const MEDIA_ROUTE = "/media";
export const PRODUCT_MEDIA_DIR = "products";

export type ImageSize = "full" | "card" | "thumb";

export const IMAGE_SIZE_SUFFIX: Record<ImageSize, string> = {
  full: "",
  card: "-800",
  thumb: "-200",
};

/** «0b5e…c3.webp» + card → «products/0b5e…c3-800.webp» (ключ в хранилище). */
export function productImageKey(fileName: string, size: ImageSize = "full"): string {
  const base = fileName.replace(/\.webp$/, "");
  return `${PRODUCT_MEDIA_DIR}/${base}${IMAGE_SIZE_SUFFIX[size]}.webp`;
}

export function productImageUrl(fileName: string, size: ImageSize = "full"): string {
  return `${MEDIA_ROUTE}/${productImageKey(fileName, size)}`;
}
