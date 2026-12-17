import fs from "node:fs";
import { loadServerConfig } from "@/server/config";
import { openDatabase } from "@/server/db/connection";
import { planDemoImages, seedDemoProducts } from "@/server/db/demo";
import { seedCategories } from "@/server/db/seed";
import { LocalFileStorage } from "@/server/media/file-storage";
import type { ProcessedImage } from "@/server/media/image-processor";
import { ProductImageStore } from "@/server/media/product-image-store";
import type { StoredImage } from "@/server/media/product-image-store";
import { SharpImageProcessor } from "@/server/media/sharp-image-processor";

if (fs.existsSync(".env")) process.loadEnvFile(".env");

/**
 * npm run db:demo — только для разработки: 24 опубликованных демо-товара с фото.
 * Фото проходят ту же обработку, что и загрузка в админке (sharp → WebP в UPLOAD_DIR);
 * у каждой строки свой файл, чтобы удаление фото в админке не задевало соседей.
 */
async function main(): Promise<void> {
  const config = loadServerConfig();
  if (config.NODE_ENV === "production") {
    console.error("✖ db:demo — только для разработки");
    process.exit(1);
  }

  const db = openDatabase(config.DATABASE_PATH);
  const processor = new SharpImageProcessor();
  const store = new ProductImageStore(new LocalFileStorage(config.UPLOAD_DIR), processor);
  const stored = new Map<string, StoredImage>();

  try {
    seedCategories(db);
    const slots = planDemoImages(db);
    const processed = new Map<string, ProcessedImage>();
    for (const slot of slots) {
      let image = processed.get(slot.source);
      if (!image) {
        image = await processor.process(fs.readFileSync(slot.source));
        processed.set(slot.source, image);
      }
      stored.set(slot.key, await store.saveProcessed(image));
    }

    const result = seedDemoProducts(db, (slot) => {
      const image = stored.get(slot.key);
      if (!image) throw new Error(`Нет фото для ${slot.key}`);
      return image;
    });
    console.log(
      `Демо-товары: добавлено ${result.created}, всего товаров ${result.products}, фото ${stored.size} (в ${config.UPLOAD_DIR}/products)`,
    );
  } catch (error) {
    await store.removeMany([...stored.values()].map((image) => image.fileName));
    throw error;
  } finally {
    db.close();
  }
}

void main();
