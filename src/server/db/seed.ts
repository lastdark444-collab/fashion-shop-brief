import { z } from "zod";
import type { SizeSet } from "@/config/sizes";
import type { Db } from "@/server/db/connection";
import type { PasswordHasher } from "@/server/lib/password-hasher";
import { SqliteUserRepository } from "@/server/repositories/sqlite/user-repository";

export interface SeedCategory {
  slug: string;
  name: string;
  sizeSet: SizeSet;
  isSystem: boolean;
}

/** Служебные категории (ТЗ 3). women, men, home — системные: на них ссылаются главная и плитки. */
export const SEED_CATEGORIES: readonly SeedCategory[] = [
  { slug: "women", name: "Женщины", sizeSet: "clothing", isSystem: true },
  { slug: "men", name: "Мужчины", sizeSet: "clothing", isSystem: true },
  { slug: "home", name: "Домашняя одежда", sizeSet: "clothing", isSystem: true },
  { slug: "shoes", name: "Обувь", sizeSet: "shoes", isSystem: false },
  { slug: "accessories", name: "Аксессуары", sizeSet: "one_size", isSystem: false },
];

export const ADMIN_MIN_PASSWORD_PRODUCTION = 12;
const ADMIN_MIN_PASSWORD = 8;
const ADMIN_NAME = "Администратор";

/**
 * Категории по slug: существующие не трогаем (администратор мог переименовать или переставить их),
 * но системный флаг ставим всегда. Возвращает число категорий в БД.
 */
export function seedCategories(db: Db): number {
  const insert = db.prepare<[string, string, string, number, number]>(`
    INSERT INTO categories (slug, name, size_set, sort_order, is_system) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (slug) DO UPDATE SET is_system = MAX(categories.is_system, excluded.is_system)
  `);
  db.transaction(() => {
    SEED_CATEGORIES.forEach((category, index) => {
      insert.run(
        category.slug,
        category.name,
        category.sizeSet,
        index + 1,
        category.isSystem ? 1 : 0,
      );
    });
  })();
  return db.prepare<[], { n: number }>("SELECT COUNT(*) AS n FROM categories").get()?.n ?? 0;
}

export interface AdminSeedOptions {
  email?: string;
  password?: string;
  production: boolean;
  hasher: PasswordHasher;
  now: Date;
}

export type AdminSeedResult =
  | { status: "created" | "exists" | "promoted"; email: string }
  | { status: "skipped"; reason: string };

export class SeedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SeedError";
  }
}

/**
 * Администратор из ADMIN_EMAIL и ADMIN_PASSWORD (почта сразу подтверждена, роль admin).
 * Уже существующему пароль не перезаписывается. Пароля по умолчанию нет: без переменных
 * в разработке шаг пропускается, в production seed отказывается работать.
 */
export async function seedAdmin(db: Db, options: AdminSeedOptions): Promise<AdminSeedResult> {
  const email = options.email?.trim().toLowerCase();
  if (!email || !options.password) {
    const reason = "не заданы ADMIN_EMAIL и ADMIN_PASSWORD";
    if (options.production) throw new SeedError(`Администратор не создан: ${reason}`);
    return { status: "skipped", reason };
  }
  if (!z.email().safeParse(email).success)
    throw new SeedError(`ADMIN_EMAIL «${email}» — не адрес почты`);

  const users = new SqliteUserRepository(db);
  const existing = users.findByEmail(email);
  if (existing) {
    if (existing.role === "admin" && existing.email_verified_at) return { status: "exists", email };
    users.setRole(existing.id, "admin");
    users.markEmailVerified(existing.id, options.now.toISOString());
    return { status: "promoted", email };
  }

  const minLength = options.production ? ADMIN_MIN_PASSWORD_PRODUCTION : ADMIN_MIN_PASSWORD;
  if (options.password.length < minLength) {
    throw new SeedError(`ADMIN_PASSWORD должен быть не короче ${minLength} символов`);
  }
  users.createVerified({
    email,
    name: ADMIN_NAME,
    passwordHash: await options.hasher.hash(options.password),
    role: "admin",
    verifiedAt: options.now.toISOString(),
  });
  return { status: "created", email };
}
