import type { OrderStatus } from "@/config/order-status";

/** Деньги в двух видах: копейки для расчётов на клиенте и готовая строка для показа. */
export interface MoneyDto {
  amountKop: number;
  formatted: string;
}

export type UserRole = "customer" | "admin";

export interface UserDto {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

/** Почта ждёт подтверждения: на неё отправлен код (или отправлялся недавно). */
export interface PendingVerificationDto {
  email: string;
  /** Через сколько секунд можно запросить код ещё раз (0 — уже можно). */
  resendInSec: number;
}

export interface CategoryDto {
  id: number;
  slug: string;
  name: string;
}

export interface ColorDto {
  id: number;
  name: string;
  hex: string;
}

/** Фото товара: оригинал (до 2400 px), копия для карточки (800 px) и миниатюра (200 px). */
export interface ImageDto {
  id: number;
  url: string;
  cardUrl: string;
  thumbUrl: string;
  alt: string;
  colorId: number;
  width: number;
  height: number;
}

export interface ProductCardDto {
  id: number;
  slug: string;
  name: string;
  price: MoneyDto;
  colors: ColorDto[];
  /** Первые два фото: основное и второй ракурс для hover. */
  images: ImageDto[];
}

export interface VariantDto {
  id: number;
  colorId: number;
  size: string;
  stock: number;
  available: boolean;
}

export interface ProductDetailDto extends ProductCardDto {
  description: string;
  category: CategoryDto;
  sizes: string[];
  variants: VariantDto[];
}

export interface ProductListDto {
  items: ProductCardDto[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface CatalogFiltersDto {
  categories: CategoryDto[];
  sizes: string[];
  colors: Array<{ name: string; hex: string }>;
  price: { min: number; max: number };
}

export interface CartItemDto {
  id: number;
  variantId: number;
  productId: number;
  productSlug: string;
  name: string;
  size: string;
  color: { name: string; hex: string };
  image: { url: string; alt: string } | null;
  unitPrice: MoneyDto;
  quantity: number;
  lineTotal: MoneyDto;
  stock: number;
  /** false — товар сняли с публикации или размер с продажи: «Недоступно», не входит в сумму и заказ. */
  available: boolean;
}

export interface CartDto {
  items: CartItemDto[];
  /** Сумма количеств доступных позиций (для счётчика в шапке). */
  count: number;
  /** Сумма только доступных позиций. */
  subtotal: MoneyDto;
  /** Сообщение после слияния гостевой корзины: часть товаров больше не продаётся. */
  notice?: string;
}

export type { OrderStatus };

export type ProductStatus = "draft" | "published" | "archived";

export interface OrderItemDto {
  id: number;
  variantId: number;
  /** Название на момент покупки */
  name: string;
  productSlug: string;
  size: string;
  colorName: string;
  image: { url: string; alt: string } | null;
  unitPrice: MoneyDto;
  quantity: number;
  lineTotal: MoneyDto;
}

export interface OrderDto {
  id: number;
  status: OrderStatus;
  total: MoneyDto;
  createdAt: string;
  items: OrderItemDto[];
}

/** Дополнительные данные ошибки, нужные клиенту для следующего шага. */
export interface ApiErrorDetails {
  /** EMAIL_NOT_VERIFIED: куда отправлен код — окно входа переходит на шаг ввода кода. */
  verification?: PendingVerificationDto;
  /** TOO_MANY_REQUESTS: через сколько секунд можно повторить. */
  retryAfterSec?: number;
}

export interface ApiErrorDto {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string[]>;
  } & ApiErrorDetails;
}

export * from "@/shared/dto/admin";
