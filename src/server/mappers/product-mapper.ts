import type {
  CategoryDto,
  ColorDto,
  ImageDto,
  ProductCardDto,
  ProductDetailDto,
  VariantDto,
} from "@/shared/dto";
import { productImageUrl } from "@/shared/lib/media";
import { compareSizes } from "@/shared/lib/sizes";
import { toMoneyDto } from "@/shared/lib/money";
import type {
  CategoryRow,
  ProductColorRow,
  ProductImageRow,
  ProductRow,
  ProductVariantRow,
} from "@/server/repositories/rows";

const CARD_IMAGE_COUNT = 2;

export function toCategoryDto(row: CategoryRow): CategoryDto {
  return { id: row.id, slug: row.slug, name: row.name };
}

export function toColorDto(row: ProductColorRow): ColorDto {
  return { id: row.id, name: row.name, hex: row.hex };
}

/** Публичное фото: без источника и автора — они только в админке. */
export function toImageDto(row: ProductImageRow): ImageDto {
  return {
    id: row.id,
    url: productImageUrl(row.file_name, "full"),
    cardUrl: productImageUrl(row.file_name, "card"),
    thumbUrl: productImageUrl(row.file_name, "thumb"),
    alt: row.alt,
    colorId: row.color_id,
    width: row.width,
    height: row.height,
  };
}

export function toVariantDto(row: ProductVariantRow): VariantDto {
  return {
    id: row.id,
    colorId: row.color_id,
    size: row.size,
    stock: row.stock,
    available: row.stock > 0,
  };
}

export function toProductCardDto(
  row: ProductRow,
  colors: ProductColorRow[],
  images: ProductImageRow[],
): ProductCardDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    price: toMoneyDto(row.price_kop),
    colors: colors.map(toColorDto),
    images: images.slice(0, CARD_IMAGE_COUNT).map(toImageDto),
  };
}

export function toProductDetailDto(
  row: ProductRow,
  category: CategoryRow,
  colors: ProductColorRow[],
  images: ProductImageRow[],
  variants: ProductVariantRow[],
): ProductDetailDto {
  return {
    ...toProductCardDto(row, colors, []),
    images: images.map(toImageDto),
    description: row.description,
    category: toCategoryDto(category),
    sizes: [...new Set(variants.map((v) => v.size))].sort(compareSizes),
    variants: variants.map(toVariantDto),
  };
}

/** Раскладывает строки дочерних таблиц по ключу для пакетного маппинга. */
export function groupBy<T, K>(rows: T[], keyOf: (row: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const bucket = map.get(key);
    if (bucket) bucket.push(row);
    else map.set(key, [row]);
  }
  return map;
}

export function groupByProductId<T extends { product_id: number }>(rows: T[]): Map<number, T[]> {
  return groupBy(rows, (row) => row.product_id);
}
