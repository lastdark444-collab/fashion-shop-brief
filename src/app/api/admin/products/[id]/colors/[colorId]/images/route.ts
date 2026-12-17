import { z } from "zod";
import { requireAdmin } from "@/server/auth/guards";
import { getContainer } from "@/server/container";
import { ValidationError } from "@/server/errors";
import { UPLOAD_LIMITS, fileError } from "@/server/media/upload-validation";
import type { UploadFile } from "@/server/media/upload-validation";
import { route } from "@/server/http/route";
import { parseInput } from "@/server/validation";

const paramsSchema = z.object({
  id: z.coerce.number().int().positive(),
  colorId: z.coerce.number().int().positive(),
});

const MB = 1024 * 1024;

/**
 * Загрузка фото цвета: multipart, поле files (несколько файлов). Размер проверяется до чтения
 * содержимого; тип — по содержимому в сервисе. Имя файла браузера в файловую систему не попадает.
 */
export const POST = route(
  async (request, context: RouteContext<"/api/admin/products/[id]/colors/[colorId]/images">) => {
    const admin = await requireAdmin();
    const { id, colorId } = parseInput(paramsSchema, await context.params);

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new ValidationError("Ожидается multipart/form-data с полем files");
    }
    const entries = form.getAll("files").filter((entry): entry is File => entry instanceof File);
    if (entries.length > UPLOAD_LIMITS.maxImagesPerColor) {
      throw fileError(`За раз — не больше ${UPLOAD_LIMITS.maxImagesPerColor} файлов`);
    }
    const files: UploadFile[] = [];
    for (const entry of entries) {
      if (entry.size > UPLOAD_LIMITS.maxFileBytes) {
        throw fileError(`«${entry.name}» больше ${UPLOAD_LIMITS.maxFileBytes / MB} МБ`);
      }
      files.push({ name: entry.name, data: Buffer.from(await entry.arrayBuffer()) });
    }
    return getContainer().adminProductService.uploadImages(admin, id, colorId, files);
  },
);
