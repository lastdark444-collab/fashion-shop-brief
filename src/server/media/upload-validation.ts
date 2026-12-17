import { ValidationError } from "@/server/errors";

/** Лимиты загрузки (ТЗ 4.8). */
export const UPLOAD_LIMITS = {
  maxFileBytes: 10 * 1024 * 1024,
  maxImagesPerColor: 8,
} as const;

export type ImageType = "jpeg" | "png" | "webp";

/**
 * Тип по содержимому (magic bytes). Расширению и Content-Type не доверяем:
 * «фото.jpg», внутри которого текст или SVG, сюда не пройдёт.
 */
export function detectImageType(data: Buffer): ImageType | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "jpeg";
  if (
    data.length >= 8 &&
    data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "png";
  }
  if (
    data.length >= 12 &&
    data.toString("ascii", 0, 4) === "RIFF" &&
    data.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export interface UploadFile {
  /** Имя, как прислал браузер; только для текста ошибки, в файловую систему не попадает. */
  name: string;
  data: Buffer;
}

const MB = 1024 * 1024;

/** Ошибки по каждому файлу собираются в одно сообщение у поля files. */
export function validateUploads(files: UploadFile[], existingCount: number): void {
  if (files.length === 0) throw fileError("Выберите файлы");
  if (existingCount + files.length > UPLOAD_LIMITS.maxImagesPerColor) {
    throw fileError(
      `У цвета не больше ${UPLOAD_LIMITS.maxImagesPerColor} фото: уже ${existingCount}, можно добавить ещё ${Math.max(0, UPLOAD_LIMITS.maxImagesPerColor - existingCount)}`,
    );
  }
  for (const file of files) {
    if (file.data.length > UPLOAD_LIMITS.maxFileBytes) {
      throw fileError(`«${file.name}» больше ${UPLOAD_LIMITS.maxFileBytes / MB} МБ`);
    }
    if (!detectImageType(file.data)) {
      throw fileError(`«${file.name}» не изображение JPG, PNG или WebP`);
    }
  }
}

export function fileError(message: string): ValidationError {
  return new ValidationError(message, { files: [message] });
}
