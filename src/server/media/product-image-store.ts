import { randomUUID } from "node:crypto";
import { PRODUCT_MEDIA_DIR, productImageKey } from "@/shared/lib/media";
import type { ImageSize } from "@/shared/lib/media";
import type { FileStorage } from "@/server/media/file-storage";
import type { ImageProcessor, ProcessedImage } from "@/server/media/image-processor";

export interface StoredImage {
  /** «<uuid>.webp» — то, что пишется в product_images.file_name. */
  fileName: string;
  width: number;
  height: number;
}

const SIZES: ImageSize[] = ["full", "card", "thumb"];
const STORED_NAME = /^([0-9a-f-]{36})(?:-800|-200)?\.webp$/;

/**
 * Фото товаров в хранилище: обработка, запись трёх размеров под сгенерированным UUID
 * (имена пользователя в файловую систему не попадают), удаление и очистка непривязанных файлов.
 */
export class ProductImageStore {
  constructor(
    private readonly storage: FileStorage,
    private readonly processor: ImageProcessor,
  ) {}

  async store(data: Buffer): Promise<StoredImage> {
    return this.saveProcessed(await this.processor.process(data));
  }

  /** Записывает уже обработанное фото (seed демо-данных обрабатывает исходник один раз). */
  async saveProcessed(image: ProcessedImage): Promise<StoredImage> {
    const fileName = `${randomUUID()}.webp`;
    try {
      await this.storage.save(productImageKey(fileName, "full"), image.full.buffer);
      await this.storage.save(productImageKey(fileName, "card"), image.card.buffer);
      await this.storage.save(productImageKey(fileName, "thumb"), image.thumb.buffer);
    } catch (error) {
      await this.remove(fileName);
      throw error;
    }
    return { fileName, width: image.full.width, height: image.full.height };
  }

  async remove(fileName: string): Promise<void> {
    await Promise.all(SIZES.map((size) => this.storage.remove(productImageKey(fileName, size))));
  }

  async removeMany(fileNames: string[]): Promise<void> {
    await Promise.all(fileNames.map((name) => this.remove(name)));
  }

  /**
   * Удаляет файлы, которых нет в БД (сохранение товара прервалось между записью файла и строки).
   * Свежие файлы не трогаем: их загрузка может ещё идти.
   */
  async cleanupOrphans(knownFileNames: Set<string>, olderThan: Date): Promise<number> {
    let removed = 0;
    for (const file of await this.storage.list(PRODUCT_MEDIA_DIR)) {
      const uuid = STORED_NAME.exec(file.name)?.[1];
      if (!uuid || knownFileNames.has(`${uuid}.webp`) || file.modifiedAt >= olderThan) continue;
      await this.storage.remove(`${PRODUCT_MEDIA_DIR}/${file.name}`);
      removed++;
    }
    return removed;
  }
}
