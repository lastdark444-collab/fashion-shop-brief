import type { OrderStatus, ProductStatus, UserRole } from "@/shared/dto";
import type { SizeSet } from "@/config/sizes";

/** Строки БД как есть (snake_case, копейки). Наружу из сервера не уходят — только через мапперы. */

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  role: UserRole;
  /** ISO-время подтверждения почты; null — почта не подтверждена, входить нельзя. */
  email_verified_at: string | null;
  created_at: string;
}

/** Пользователь для админки: с числом заказов. */
export interface UserListRow extends UserRow {
  order_count: number;
}

export interface EmailVerificationCodeRow {
  id: number;
  user_id: number;
  /** HMAC-SHA256 от кода; сам код не хранится. */
  code_hash: string;
  expires_at: string;
  /** Число неверных попыток ввода. */
  attempts: number;
  consumed_at: string | null;
  created_at: string;
}

export interface SessionRow {
  id: string;
  user_id: number;
  expires_at: string;
}

export interface CategoryRow {
  id: number;
  slug: string;
  name: string;
  size_set: SizeSet;
  sort_order: number;
  /** 1 — women, men, home: нельзя удалить и сменить slug. */
  is_system: number;
}

export interface CategoryWithCountRow extends CategoryRow {
  product_count: number;
}

export interface ProductRow {
  id: number;
  slug: string;
  name: string;
  description: string;
  price_kop: number;
  category_id: number;
  status: ProductStatus;
  is_new: number;
  created_at: string;
  updated_at: string;
}

/** Строка списка товаров в админке: категория, миниатюра, суммарный остаток. */
export interface AdminProductListRow extends ProductRow {
  category_name: string;
  total_stock: number;
  thumb_file: string | null;
}

export interface ProductColorRow {
  id: number;
  product_id: number;
  name: string;
  hex: string;
  sort_order: number;
}

export interface ProductImageRow {
  id: number;
  product_id: number;
  color_id: number;
  /** UUID.webp; путь и уменьшенные копии строит код (shared/lib/media). */
  file_name: string;
  alt: string;
  sort_order: number;
  width: number;
  height: number;
  source_url: string | null;
  author: string | null;
  license: string | null;
}

export interface ProductVariantRow {
  id: number;
  product_id: number;
  color_id: number;
  size: string;
  stock: number;
  /** 0 — размер снят с продажи, но есть в старых заказах. */
  is_active: number;
}

/** Вариант вместе с данными товара, нужными для корзины и заказа. */
export interface VariantInfoRow {
  id: number;
  product_id: number;
  product_name: string;
  product_status: ProductStatus;
  price_kop: number;
  color_name: string;
  size: string;
  stock: number;
  is_active: number;
}

export interface CartItemRow {
  id: number;
  user_id: number;
  variant_id: number;
  quantity: number;
}

/** Вариант со всем, что нужно для строки корзины: товар, цвет и подходящее фото. */
export interface VariantLineRow {
  variant_id: number;
  size: string;
  stock: number;
  is_active: number;
  color_id: number;
  color_name: string;
  color_hex: string;
  product_id: number;
  product_slug: string;
  product_name: string;
  product_status: ProductStatus;
  price_kop: number;
  image_file: string | null;
  image_alt: string | null;
}

/** Позиция корзины пользователя: строка cart_items + данные варианта. */
export interface CartLineRow extends CartItemRow, VariantLineRow {}

export interface OrderRow {
  id: number;
  user_id: number;
  status: OrderStatus;
  total_kop: number;
  created_at: string;
  updated_at: string;
}

/** Заказ для админки: покупатель и число позиций. */
export interface AdminOrderListRow extends OrderRow {
  user_name: string;
  user_email: string;
  item_count: number;
}

export interface OrderItemRow {
  id: number;
  order_id: number;
  variant_id: number;
  /** Название, цвет и размер на момент покупки. */
  name_snapshot: string;
  color_snapshot: string;
  size_snapshot: string;
  price_kop: number;
  quantity: number;
}

/** Позиция заказа со ссылкой на товар и фото варианта (страница «Спасибо за заказ», админка). */
export interface OrderLineRow extends OrderItemRow {
  product_id: number;
  product_slug: string;
  image_file: string | null;
  image_alt: string | null;
}

/** Вариант с маленьким остатком для дашборда. */
export interface LowStockRow {
  variant_id: number;
  product_id: number;
  product_name: string;
  color_name: string;
  size: string;
  stock: number;
}
