import { EMAIL_CODE } from "@/shared/lib/limits";
import { loadServerConfig, resolveCodeSecret } from "@/server/config";
import type { ServerConfig } from "@/server/config";
import { openDatabase } from "@/server/db/connection";
import type { Db } from "@/server/db/connection";
import { SqliteTransactionRunner } from "@/server/db/transaction";
import { OrderStatusPolicy } from "@/server/domain/order-status-policy";
import { systemClock } from "@/server/lib/clock";
import type { Clock } from "@/server/lib/clock";
import { HmacCodeHasher, generateNumericCode } from "@/server/lib/code-hasher";
import { BcryptPasswordHasher } from "@/server/lib/password-hasher";
import type { PasswordHasher } from "@/server/lib/password-hasher";
import { RateLimiter } from "@/server/lib/rate-limiter";
import { createMailSender } from "@/server/mail/create-mail-sender";
import type { MailSender } from "@/server/mail/mail-sender";
import { LocalFileStorage } from "@/server/media/file-storage";
import type { FileStorage } from "@/server/media/file-storage";
import type { ImageProcessor } from "@/server/media/image-processor";
import { ProductImageStore } from "@/server/media/product-image-store";
import { SharpImageProcessor } from "@/server/media/sharp-image-processor";
import { SqliteAdminProductRepository } from "@/server/repositories/sqlite/admin-product-repository";
import { SqliteCartRepository } from "@/server/repositories/sqlite/cart-repository";
import { SqliteCategoryRepository } from "@/server/repositories/sqlite/category-repository";
import { SqliteFavoriteRepository } from "@/server/repositories/sqlite/favorite-repository";
import { SqliteOrderRepository } from "@/server/repositories/sqlite/order-repository";
import { SqliteProductColorRepository } from "@/server/repositories/sqlite/product-color-repository";
import { SqliteProductImageRepository } from "@/server/repositories/sqlite/product-image-repository";
import { SqliteProductRepository } from "@/server/repositories/sqlite/product-repository";
import { SqliteSessionRepository } from "@/server/repositories/sqlite/session-repository";
import { SqliteUserRepository } from "@/server/repositories/sqlite/user-repository";
import { SqliteVariantRepository } from "@/server/repositories/sqlite/variant-repository";
import { SqliteVerificationCodeRepository } from "@/server/repositories/sqlite/verification-code-repository";
import { AdminCategoryService } from "@/server/services/admin-category-service";
import { AdminOrderService } from "@/server/services/admin-order-service";
import { AdminProductService } from "@/server/services/admin-product-service";
import { AdminDashboardService, AdminUserService } from "@/server/services/admin-user-service";
import { AuthService } from "@/server/services/auth-service";
import { CartService } from "@/server/services/cart-service";
import { CatalogService } from "@/server/services/catalog-service";
import { FavoritesService } from "@/server/services/favorites-service";
import { OrderService } from "@/server/services/order-service";
import { VerificationService } from "@/server/services/verification-service";

export interface ContainerOptions {
  /** Реализация почты: SMTP, консоль (разработка) или фейк в тестах. */
  mailSender: MailSender;
  /** Секрет HMAC для кодов подтверждения (EMAIL_CODE_SECRET). */
  codeSecret: string;
  /** Хранилище загруженных фото: LocalFileStorage(UPLOAD_DIR) или в памяти в тестах. */
  fileStorage: FileStorage;
  imageProcessor?: ImageProcessor;
  hasher?: PasswordHasher;
  clock?: Clock;
  sessionTtlDays?: number;
  /** Генератор кода; в тестах подменяется, чтобы код был известен заранее. */
  generateCode?: () => string;
}

/** Composition root: единственное место, где реализации связываются с сервисами. */
export function createContainer(db: Db, options: ContainerOptions) {
  const tx = new SqliteTransactionRunner(db);
  const clock = options.clock ?? systemClock;
  const hasher = options.hasher ?? new BcryptPasswordHasher();

  const repositories = {
    users: new SqliteUserRepository(db),
    sessions: new SqliteSessionRepository(db),
    verificationCodes: new SqliteVerificationCodeRepository(db),
    categories: new SqliteCategoryRepository(db),
    products: new SqliteProductRepository(db),
    adminProducts: new SqliteAdminProductRepository(db),
    colors: new SqliteProductColorRepository(db),
    images: new SqliteProductImageRepository(db),
    variants: new SqliteVariantRepository(db),
    favorites: new SqliteFavoriteRepository(db),
    cart: new SqliteCartRepository(db),
    orders: new SqliteOrderRepository(db),
  };

  const imageStore = new ProductImageStore(
    options.fileStorage,
    options.imageProcessor ?? new SharpImageProcessor(),
  );
  const catalog = new CatalogService(repositories.products, repositories.categories);
  const verification = new VerificationService(
    repositories.users,
    repositories.verificationCodes,
    options.mailSender,
    new HmacCodeHasher(options.codeSecret),
    clock,
    tx,
    options.generateCode ?? (() => generateNumericCode(EMAIL_CODE.length)),
  );

  return {
    db,
    repositories,
    hasher,
    imageStore,
    fileStorage: options.fileStorage,
    rateLimiter: new RateLimiter(clock),
    verificationService: verification,
    authService: new AuthService(
      repositories.users,
      repositories.sessions,
      hasher,
      verification,
      clock,
      { sessionTtlDays: options.sessionTtlDays ?? 30 },
    ),
    catalogService: catalog,
    cartService: new CartService(repositories.cart, repositories.variants, tx),
    favoritesService: new FavoritesService(repositories.favorites, repositories.products, catalog),
    orderService: new OrderService(
      repositories.orders,
      repositories.cart,
      repositories.variants,
      tx,
    ),
    adminProductService: new AdminProductService(
      repositories.adminProducts,
      repositories.categories,
      repositories.colors,
      repositories.images,
      repositories.variants,
      imageStore,
      tx,
      clock,
    ),
    adminCategoryService: new AdminCategoryService(repositories.categories),
    adminOrderService: new AdminOrderService(
      repositories.orders,
      repositories.users,
      repositories.variants,
      new OrderStatusPolicy(),
      tx,
      clock,
    ),
    adminUserService: new AdminUserService(repositories.users),
    adminDashboardService: new AdminDashboardService(
      repositories.adminProducts,
      repositories.orders,
      repositories.users,
      repositories.variants,
      clock,
    ),
  };
}

export type Container = ReturnType<typeof createContainer>;

/*
 * В dev Next.js перезагружает модули. Подключение к БД одно на процесс (globalThis),
 * а сервисы живут в модуле и пересобираются вместе с кодом — иначе после правки
 * остались бы экземпляры старых классов.
 */
const globalForDb = globalThis as typeof globalThis & { __seamDb?: Db };
let container: Container | undefined;

export function getContainer(config: ServerConfig = loadServerConfig()): Container {
  globalForDb.__seamDb ??= openDatabase(config.DATABASE_PATH);
  container ??= createContainer(globalForDb.__seamDb, {
    sessionTtlDays: config.SESSION_TTL_DAYS,
    // Почта выбирается по окружению: SMTP, консоль в разработке, ошибка в production без SMTP
    mailSender: createMailSender(config),
    codeSecret: resolveCodeSecret(config),
    fileStorage: new LocalFileStorage(config.UPLOAD_DIR),
  });
  return container;
}
