import sharp from "sharp";
import type { Sharp } from "sharp";
import { IMAGE_LIMITS, ImageProcessingError } from "@/server/media/image-processor";
import type {
  ImageProcessor,
  ProcessedImage,
  ProcessedImageVariant,
} from "@/server/media/image-processor";

/**
 * Обработка на sharp (ТЗ 4.8): поворот по EXIF, удаление метаданных (sharp не переносит их
 * без withMetadata), длинная сторона до 2400 px, WebP качества 85 и копии 800 и 200 px.
 */
export class SharpImageProcessor implements ImageProcessor {
  async process(input: Buffer): Promise<ProcessedImage> {
    let base: Buffer;
    try {
      // failOn: "error" — битый файл не превращается в серый прямоугольник
      base = await sharp(input, { failOn: "error" }).rotate().toBuffer();
    } catch {
      throw new ImageProcessingError();
    }

    const [full, card, thumb] = await Promise.all([
      this.encode(
        sharp(base).resize({
          width: IMAGE_LIMITS.maxSide,
          height: IMAGE_LIMITS.maxSide,
          fit: "inside",
          withoutEnlargement: true,
        }),
      ),
      this.encode(sharp(base).resize({ width: IMAGE_LIMITS.cardWidth, withoutEnlargement: true })),
      this.encode(sharp(base).resize({ width: IMAGE_LIMITS.thumbWidth, withoutEnlargement: true })),
    ]);
    return { full, card, thumb };
  }

  private async encode(pipeline: Sharp): Promise<ProcessedImageVariant> {
    const { data, info } = await pipeline
      .webp({ quality: IMAGE_LIMITS.quality })
      .toBuffer({ resolveWithObject: true });
    return { buffer: data, width: info.width, height: info.height };
  }
}
