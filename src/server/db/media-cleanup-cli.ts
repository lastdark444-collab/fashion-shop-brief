import fs from "node:fs";
import { loadServerConfig } from "@/server/config";
import { openDatabase } from "@/server/db/connection";
import { LocalFileStorage } from "@/server/media/file-storage";
import { ProductImageStore } from "@/server/media/product-image-store";
import { SharpImageProcessor } from "@/server/media/sharp-image-processor";
import { SqliteProductImageRepository } from "@/server/repositories/sqlite/product-image-repository";

if (fs.existsSync(".env")) process.loadEnvFile(".env");

/**
 * npm run media:cleanup — удаляет из UPLOAD_DIR файлы фото, которых нет в БД
 * (сохранение товара прервалось). Свежие файлы (моложе часа) не трогает: их загрузка может идти.
 * То же самое происходит автоматически перед каждой загрузкой фото в админке.
 */
async function main(): Promise<void> {
  const config = loadServerConfig();
  const db = openDatabase(config.DATABASE_PATH);
  try {
    const store = new ProductImageStore(
      new LocalFileStorage(config.UPLOAD_DIR),
      new SharpImageProcessor(),
    );
    const known = new Set(new SqliteProductImageRepository(db).allFileNames());
    const removed = await store.cleanupOrphans(known, new Date(Date.now() - 60 * 60 * 1000));
    console.log(`Удалено непривязанных файлов: ${removed}`);
  } finally {
    db.close();
  }
}

void main();
