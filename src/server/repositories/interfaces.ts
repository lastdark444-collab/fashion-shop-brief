import type { OrderStatus, ProductStatus, UserRole } from "@/shared/dto";
import type { ProductSort } from "@/shared/schemas/catalog";
import type { SizeSet } from "@/config/sizes";
import type {
  AdminOrderListRow,
  AdminProductListRow,
  CartItemRow,
  CartLineRow,
  CategoryRow,
  CategoryWithCountRow,
  EmailVerificationCodeRow,
  LowStockRow,
  OrderLineRow,
  OrderRow,
  ProductColorRow,
  ProductImageRow,
  ProductRow,
  ProductVariantRow,
  SessionRow,
  UserListRow,
  UserRow,
  VariantInfoRow,
  VariantLineRow,
} from "@/server/repositories/rows";

export interface NewUser {
  email: string;
  passwordHash: string;
  name: string;
}

export interface UserRepository {
  findById(id: number): UserRow | undefined;
  findByEmail(email: string): UserRow | undefined;
  /** Новый пользователь с неподтверждённой почтой. */
  create(user: NewUser): UserRow;
  /** Пользователь с заданной ролью и уже подтверждённой почтой (администратор из seed). */
  createVerified(user: NewUser & { role: UserRole; verifiedAt: string }): UserRow;
  /** Повторная регистрация на неподтверждённую почту: новые имя и пароль. */
  updateUnverified(id: number, data: { name: string; passwordHash: string }): UserRow;
  markEmailVerified(id: number, atIso: string): void;
  setRole(id: number, role: UserRole): void;
  listWithOrderCounts(): UserListRow[];
  count(): number;
}

export interface NewVerificationCode {
  userId: number;
  codeHash: string;
  expiresAt: string;
  createdAt: string;
}

export interface VerificationCodeRepository {
  create(code: NewVerificationCode): EmailVerificationCodeRow;
  /** Последний непогашенный код пользователя (срок не проверяется). */
  findLatestActive(userId: number): EmailVerificationCodeRow | undefined;
  /** Время создания кодов, выданных после `sinceIso`, новые первыми (для лимитов отправки). */
  listIssuedSince(userId: number, sinceIso: string): string[];
  /** Число неверных попыток после увеличения на 1. */
  incrementAttempts(id: number): number;
  consume(id: number, atIso: string): void;
  /** Гасит все действующие коды пользователя (перед выдачей нового). */
  consumeAllActive(userId: number, atIso: string): void;
}

export interface SessionRepository {
  create(session: SessionRow): void;
  /** Сессия, срок которой ещё не истёк на момент `nowIso`. */
  findActive(id: string, nowIso: string): SessionRow | undefined;
  delete(id: string): void;
  deleteExpired(nowIso: string): void;
}

export interface CategoryFields {
  slug: string;
  name: string;
  sizeSet: SizeSet;
  sortOrder: number;
}

export interface CategoryRepository {
  /** По sort_order, затем id. */
  findAll(): CategoryRow[];
  findById(id: number): CategoryRow | undefined;
  findBySlug(slug: string): CategoryRow | undefined;
  /** Категории, где есть опубликованные товары (колонка «Коллекции» в подвале). */
  findWithPublishedProducts(): CategoryRow[];
  listWithProductCounts(): CategoryWithCountRow[];
  countProducts(id: number): number;
  create(fields: CategoryFields & { isSystem?: boolean }): CategoryRow;
  update(id: number, fields: Partial<CategoryFields>): CategoryRow;
  delete(id: number): void;
}

export interface ProductFilter {
  categorySlug?: string;
  /** true — только «Новая коллекция». */
  isNew?: boolean;
  sizes?: string[];
  colors?: string[];
  minPriceKop?: number;
  maxPriceKop?: number;
  sort: ProductSort;
  limit: number;
  offset: number;
}

export interface ProductFilterOptionsRow {
  sizes: string[];
  colors: Array<{ name: string; hex: string }>;
  minPriceKop: number;
  maxPriceKop: number;
}

/** Чтение каталога для витрины: всё, кроме findBySlug, — только опубликованные товары. */
export interface ProductRepository {
  findMany(filter: ProductFilter): { rows: ProductRow[]; total: number };
  /** Любой статус: страница товара проверяет статус сама (предпросмотр черновика админом). */
  findBySlug(slug: string): ProductRow | undefined;
  findPublishedByIds(ids: number[]): ProductRow[];
  /** Последний опубликованный товар категории (карточка рядом с плиткой на главной). */
  findLatestInCategory(categorySlug: string): ProductRow | undefined;
  findColorsByProductIds(ids: number[]): ProductColorRow[];
  findImagesByProductIds(ids: number[]): ProductImageRow[];
  findActiveVariantsByProductId(id: number): ProductVariantRow[];
  /** Размеры, цвета и диапазон цен опубликованных товаров — по всем или в пределах категории. */
  getFilterOptions(categorySlug?: string): ProductFilterOptionsRow;
}

export interface AdminProductFilter {
  q?: string;
  categoryId?: number;
  status?: ProductStatus;
  sort: "updated" | "name" | "price_asc" | "price_desc";
  limit: number;
  offset: number;
}

export interface ProductFields {
  slug: string;
  name: string;
  description: string;
  priceKop: number;
  categoryId: number;
  isNew: boolean;
}

/** Товары для админки: все статусы. */
export interface AdminProductRepository {
  list(filter: AdminProductFilter): { rows: AdminProductListRow[]; total: number };
  findById(id: number): ProductRow | undefined;
  findBySlug(slug: string): ProductRow | undefined;
  create(fields: ProductFields, nowDb: string): ProductRow;
  update(id: number, fields: Partial<ProductFields>, nowDb: string): ProductRow;
  setStatus(id: number, status: ProductStatus, nowDb: string): void;
  /** Отметка об изменении (цвета, фото, остатки правятся отдельными запросами). */
  touch(id: number, nowDb: string): void;
  delete(id: number): void;
  /** Есть ли товар в оформленных заказах (тогда удалить нельзя, только архивировать). */
  hasOrders(id: number): boolean;
  countByStatus(): Record<ProductStatus, number>;
}

export interface ProductColorRepository {
  listByProduct(productId: number): ProductColorRow[];
  findById(id: number): ProductColorRow | undefined;
  create(
    productId: number,
    color: { name: string; hex: string; sortOrder: number },
  ): ProductColorRow;
  update(id: number, color: { name: string; hex: string; sortOrder: number }): void;
  delete(id: number): void;
  hasOrders(colorId: number): boolean;
}

export interface NewProductImage {
  productId: number;
  colorId: number;
  fileName: string;
  alt: string;
  sortOrder: number;
  width: number;
  height: number;
}

export interface ProductImageRepository {
  listByProduct(productId: number): ProductImageRow[];
  listByColor(colorId: number): ProductImageRow[];
  findById(id: number): ProductImageRow | undefined;
  create(image: NewProductImage): ProductImageRow;
  update(
    id: number,
    fields: {
      alt: string;
      sourceUrl: string | null;
      author: string | null;
      license: string | null;
    },
  ): void;
  setSortOrder(id: number, sortOrder: number): void;
  delete(id: number): void;
  /** Имена файлов всех фото — для очистки непривязанных файлов. */
  allFileNames(): string[];
}

export interface VariantRepository {
  findById(id: number): VariantInfoRow | undefined;
  findByIds(ids: number[]): VariantInfoRow[];
  /** Варианты с данными для строки корзины (для гостевой корзины без записи в БД). */
  findLines(ids: number[]): VariantLineRow[];
  /** Списывает остаток, только если его хватает. Возвращает false, если не хватило. */
  decrementStock(id: number, quantity: number): boolean;
  /** Возврат на склад при отмене заказа. */
  incrementStock(id: number, quantity: number): void;
  /** Все варианты товара, включая снятые с продажи (сетка остатков в админке). */
  listByProduct(productId: number): ProductVariantRow[];
  /** Вставляет или обновляет вариант и возвращает его в продажу. */
  upsert(productId: number, colorId: number, size: string, stock: number): void;
  setActive(id: number, active: boolean): void;
  delete(id: number): void;
  /** Есть ли вариант в оформленных заказах. */
  isOrdered(id: number): boolean;
  /** Активные варианты опубликованных и черновых товаров с остатком не больше порога. */
  lowStock(threshold: number, limit: number): LowStockRow[];
}

export interface FavoriteRepository {
  listProductIds(userId: number): number[];
  add(userId: number, productId: number): void;
  remove(userId: number, productId: number): void;
}

export interface CartRepository {
  findLines(userId: number): CartLineRow[];
  findItem(userId: number, itemId: number): CartItemRow | undefined;
  findByVariant(userId: number, variantId: number): CartItemRow | undefined;
  /** Ставит точное количество варианта (вставка или обновление). */
  upsert(userId: number, variantId: number, quantity: number): void;
  setQuantity(itemId: number, quantity: number): void;
  remove(userId: number, itemId: number): boolean;
  clear(userId: number): void;
}

export interface NewOrder {
  userId: number;
  status: OrderStatus;
  totalKop: number;
  items: Array<{
    variantId: number;
    nameSnapshot: string;
    colorSnapshot: string;
    sizeSnapshot: string;
    priceKop: number;
    quantity: number;
  }>;
}

export interface AdminOrderFilter {
  status?: OrderStatus;
  /** Номер заказа (если число) или часть почты. */
  q?: string;
  limit: number;
  offset: number;
}

export interface OrderRepository {
  create(order: NewOrder): number;
  findById(id: number): OrderRow | undefined;
  findItems(orderId: number): OrderLineRow[];
  list(filter: AdminOrderFilter): { rows: AdminOrderListRow[]; total: number };
  updateStatus(id: number, status: OrderStatus, nowDb: string): void;
  count(): number;
  countSince(sinceDb: string): number;
  /** Сумма заказов без отменённых, в копейках. */
  revenueKop(): number;
}
