import { PRODUCT_MEDIA_DIR } from "@/shared/lib/media";
import { getContainer } from "@/server/container";
import { UnsafePathError } from "@/server/media/file-storage";

/** Только сгенерированные имена: products/<uuid>.webp и уменьшенные копии -800/-200. */
const ALLOWED_FILE = /^[0-9a-f-]{36}(?:-800|-200)?\.webp$/;

const notFound = () => new Response("Not found", { status: 404 });

/**
 * Раздача загруженных фото из UPLOAD_DIR (ТЗ 4.8). Файлы, добавленные после сборки,
 * Next.js из public/ не раздаёт — поэтому отдельный маршрут. Путь проверяется дважды:
 * здесь (только имена вида UUID.webp) и в LocalFileStorage (выход из каталога невозможен).
 * Имя файла никогда не меняется, поэтому кэш — на год.
 */
export async function GET(_request: Request, { params }: RouteContext<"/media/[...path]">) {
  const { path } = await params;
  if (path.length !== 2 || path[0] !== PRODUCT_MEDIA_DIR || !ALLOWED_FILE.test(path[1])) {
    return notFound();
  }

  try {
    const data = await getContainer().fileStorage.read(path.join("/"));
    if (!data) return notFound();
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(data.length),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof UnsafePathError) return notFound();
    throw error;
  }
}
