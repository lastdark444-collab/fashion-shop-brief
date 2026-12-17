import type { ImageDto, MoneyDto, OrderStatus, ProductStatus, UserRole } from "@/shared/dto";
import type { SizeSet } from "@/config/sizes";

/*
 * DTO админки. В отличие от публичных, содержат статусы, остатки и источник фото.
 * На витрину не отдаются.
 */

export interface PagedDto<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface AdminCategoryDto {
  id: number;
  slug: string;
  name: string;
  sizeSet: SizeSet;
  sortOrder: number;
  isSystem: boolean;
  productCount: number;
}

export interface AdminProductListItemDto {
  id: number;
  slug: string;
  name: string;
  categoryName: string;
  price: MoneyDto;
  status: ProductStatus;
  totalStock: number;
  updatedAt: string;
  thumbUrl: string | null;
}

export interface AdminImageDto extends ImageDto {
  sortOrder: number;
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
}

export interface AdminColorDto {
  id: number;
  name: string;
  hex: string;
  sortOrder: number;
  images: AdminImageDto[];
}

export interface AdminVariantDto {
  id: number;
  colorId: number;
  size: string;
  stock: number;
  isActive: boolean;
}

export interface ReadinessItemDto {
  key: string;
  label: string;
  done: boolean;
}

export interface AdminProductDto {
  id: number;
  slug: string;
  name: string;
  description: string;
  /** Цена строкой для поля формы: «4999» или «4999,50». */
  priceRub: string;
  price: MoneyDto;
  category: { id: number; name: string; slug: string; sizeSet: SizeSet };
  status: ProductStatus;
  isNew: boolean;
  createdAt: string;
  updatedAt: string;
  colors: AdminColorDto[];
  variants: AdminVariantDto[];
  /** Размеры набора категории — столбцы сетки остатков. */
  sizes: string[];
  readiness: { ready: boolean; items: ReadinessItemDto[] };
  /** Товар есть в заказах: удалить нельзя, только архивировать. */
  hasOrders: boolean;
}

export interface AdminOrderListItemDto {
  id: number;
  createdAt: string;
  customer: { name: string; email: string };
  itemCount: number;
  total: MoneyDto;
  status: OrderStatus;
}

export interface AdminOrderItemDto {
  id: number;
  productId: number;
  productSlug: string;
  name: string;
  color: string;
  size: string;
  quantity: number;
  unitPrice: MoneyDto;
  lineTotal: MoneyDto;
  thumbUrl: string | null;
}

export interface AdminOrderDto {
  id: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  customer: { id: number; name: string; email: string };
  items: AdminOrderItemDto[];
  total: MoneyDto;
  /** Куда можно перевести заказ из текущего статуса. */
  allowedTransitions: OrderStatus[];
}

export interface AdminUserDto {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  verified: boolean;
  createdAt: string;
  orderCount: number;
}

export interface LowStockDto {
  variantId: number;
  productId: number;
  productName: string;
  colorName: string;
  size: string;
  stock: number;
}

export interface DashboardDto {
  products: { published: number; drafts: number; total: number };
  orders: { today: number; total: number };
  /** Сумма заказов без отменённых. */
  revenue: MoneyDto;
  users: number;
  lowStock: LowStockDto[];
  recentOrders: AdminOrderListItemDto[];
}
