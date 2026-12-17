export interface ProcessedImageVariant {
  buffer: Buffer;
  width: number;
  height: number;
}

/** Результат обработки загрузки: три WebP-файла. Исходник не сохраняется. */
export interface ProcessedImage {
  /** Длинная сторона не больше 2400 px. */
  full: ProcessedImageVariant;
  /** Ширина до 800 px — карточка товара. */
  card: ProcessedImageVariant;
  /** Ширина до 200 px — миниатюры админки и галереи. */
  thumb: ProcessedImageVariant;
}

/** Обработка изображений; реализация на sharp, в тестах подменяется. */
export interface ImageProcessor {
  /** Бросает ImageProcessingError, если файл не открывается как изображение. */
  process(input: Buffer): Promise<ProcessedImage>;
}

export class ImageProcessingError extends Error {
  constructor(message = "Файл не открывается как изображение") {
    super(message);
    this.name = "ImageProcessingError";
  }
}

export const IMAGE_LIMITS = {
  maxSide: 2400,
  cardWidth: 800,
  thumbWidth: 200,
  quality: 85,
} as const;
