import fs from "node:fs";
import { loadServerConfig } from "@/server/config";
import { openDatabase } from "@/server/db/connection";
import { SeedError, seedAdmin, seedCategories } from "@/server/db/seed";
import { BcryptPasswordHasher } from "@/server/lib/password-hasher";

if (fs.existsSync(".env")) process.loadEnvFile(".env");

/**
 * npm run db:seed — схема, миграции, 5 категорий и администратор из .env.
 * Товаров, заказов и покупателей не создаёт (демо-товары — npm run db:demo).
 */
async function main(): Promise<void> {
  const config = loadServerConfig();
  const db = openDatabase(config.DATABASE_PATH);
  try {
    const categories = seedCategories(db);
    const admin = await seedAdmin(db, {
      email: config.ADMIN_EMAIL,
      password: config.ADMIN_PASSWORD,
      production: config.NODE_ENV === "production",
      hasher: new BcryptPasswordHasher(),
      now: new Date(),
    });

    console.log(`БД ${config.DATABASE_PATH}: категорий ${categories}`);
    const messages = {
      created: "создан",
      promoted: "назначен из существующего пользователя",
      exists: "уже есть, пароль не изменён",
    } as const;
    console.log(
      admin.status === "skipped"
        ? `Администратор не создан: ${admin.reason} (см. .env.example)`
        : `Администратор ${admin.email}: ${messages[admin.status]}`,
    );
  } catch (error) {
    if (!(error instanceof SeedError)) throw error;
    console.error(`✖ ${error.message}`);
    process.exitCode = 1;
  } finally {
    db.close();
  }
}

void main();
