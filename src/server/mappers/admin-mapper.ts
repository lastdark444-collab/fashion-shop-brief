import type {
  AdminCategoryDto,
  AdminColorDto,
  AdminImageDto,
  AdminProductDto,
  AdminProductListItemDto,
  AdminUserDto,
  AdminVariantDto,
  LowStockDto,
  ReadinessItemDto,
} from "@/shared/dto";
import { parseDbDate } from "@/shared/lib/format";
import { productImageUrl } from "@/shared/lib/media";
import { toMoneyDto } from "@/shared/lib/money";
import { SIZE_SETS } from "@/config/sizes";
import { groupBy, toImageDto } from "@/server/mappers/product-mapper";
import type {
  AdminProductListRow,
  CategoryRow,
  CategoryWithCountRow,
  LowStockRow,
  ProductColorRow,
  ProductImageRow,
  ProductRow,
  ProductVariantRow,
  UserListRow,
} from "@/server/repositories/rows";

const iso = (value: string) => parseDbDate(value).toISOString();

/** 499900 → «4999», 499950 → «4999,50» — для поля цены в форме. */
export function kopToRubInput(kop: number): string {
  const rub = Math.floor(kop / 100);
  const rest = kop % 100;
  return rest === 0 ? String(rub) : `${rub},${String(rest).padStart(2, "0")}`;
}

export function toAdminCategoryDto(row: CategoryWithCountRow): AdminCategoryDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    sizeSet: row.size_set,
    sortOrder: row.sort_order,
    isSystem: row.is_system === 1,
    productCount: row.product_count,
  };
}

export function toAdminProductListItemDto(row: AdminProductListRow): AdminProductListItemDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    categoryName: row.category_name,
    price: toMoneyDto(row.price_kop),
    status: row.status,
    totalStock: row.total_stock,
    updatedAt: iso(row.updated_at),
    thumbUrl: row.thumb_file ? productImageUrl(row.thumb_file, "thumb") : null,
  };
}

export function toAdminImageDto(row: ProductImageRow): AdminImageDto {
  return {
    ...toImageDto(row),
    sortOrder: row.sort_order,
    sourceUrl: row.source_url,
    author: row.author,
    license: row.license,
  };
}

function toAdminVariantDto(row: ProductVariantRow): AdminVariantDto {
  return {
    id: row.id,
    colorId: row.color_id,
    size: row.size,
    stock: row.stock,
    isActive: row.is_active === 1,
  };
}

export function toAdminProductDto(params: {
  product: ProductRow;
  category: CategoryRow;
  colors: ProductColorRow[];
  images: ProductImageRow[];
  variants: ProductVariantRow[];
  readiness: { ready: boolean; items: ReadinessItemDto[] };
  hasOrders: boolean;
}): AdminProductDto {
  const { product, category, colors, images, variants } = params;
  const imagesByColor = groupBy(images, (image) => image.color_id);
  const colorDtos: AdminColorDto[] = colors.map((color) => ({
    id: color.id,
    name: color.name,
    hex: color.hex,
    sortOrder: color.sort_order,
    images: (imagesByColor.get(color.id) ?? []).map(toAdminImageDto),
  }));

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    priceRub: kopToRubInput(product.price_kop),
    price: toMoneyDto(product.price_kop),
    category: {
      id: category.id,
      name: category.name,
      slug: category.slug,
      sizeSet: category.size_set,
    },
    status: product.status,
    isNew: product.is_new === 1,
    createdAt: iso(product.created_at),
    updatedAt: iso(product.updated_at),
    colors: colorDtos,
    variants: variants.map(toAdminVariantDto),
    sizes: [...SIZE_SETS[category.size_set]],
    readiness: params.readiness,
    hasOrders: params.hasOrders,
  };
}

export function toAdminUserDto(row: UserListRow): AdminUserDto {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    verified: row.email_verified_at !== null,
    createdAt: iso(row.created_at),
    orderCount: row.order_count,
  };
}

export function toLowStockDto(row: LowStockRow): LowStockDto {
  return {
    variantId: row.variant_id,
    productId: row.product_id,
    productName: row.product_name,
    colorName: row.color_name,
    size: row.size,
    stock: row.stock,
  };
}
