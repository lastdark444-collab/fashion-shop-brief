import fs from "node:fs/promises";
import path from "node:path";

/** Хранилище файлов по ключу вида «products/<uuid>.webp». В тестах — в памяти. */
export interface FileStorage {
  save(key: string, data: Buffer): Promise<void>;
  /** null — файла нет. */
  read(key: string): Promise<Buffer | null>;
  /** Отсутствующий файл — не ошибка. */
  remove(key: string): Promise<void>;
  /** Файлы каталога: имя и время изменения (для очистки непривязанных). */
  list(dir: string): Promise<Array<{ name: string; modifiedAt: Date }>>;
}

/** Ключ — только латиница, цифры, «-», «_», «.» и «/» между частями; без «..» и абсолютных путей. */
const SAFE_KEY = /^[a-z0-9_-]+(?:\/[a-z0-9_.-]+)*$/i;

export class UnsafePathError extends Error {
  constructor() {
    super("Недопустимый путь к файлу");
    this.name = "UnsafePathError";
  }
}

/**
 * Файлы на диске в каталоге UPLOAD_DIR (по умолчанию ./uploads — не в public/ и не в репозитории).
 * Любой путь проверяется: выйти из корня хранилища нельзя.
 */
export class LocalFileStorage implements FileStorage {
  private readonly root: string;

  constructor(rootDir: string) {
    this.root = path.resolve(rootDir);
  }

  /** Абсолютный путь внутри корня; попытка выйти за его пределы — UnsafePathError. */
  resolve(key: string): string {
    if (!SAFE_KEY.test(key) || key.split("/").some((part) => part === ".." || part === ".")) {
      throw new UnsafePathError();
    }
    const full = path.resolve(this.root, key);
    if (!full.startsWith(this.root + path.sep)) throw new UnsafePathError();
    return full;
  }

  async save(key: string, data: Buffer): Promise<void> {
    const full = this.resolve(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
  }

  async read(key: string): Promise<Buffer | null> {
    try {
      return await fs.readFile(this.resolve(key));
    } catch (error) {
      if (error instanceof UnsafePathError) throw error;
      return null;
    }
  }

  async remove(key: string): Promise<void> {
    await fs.rm(this.resolve(key), { force: true });
  }

  async list(dir: string): Promise<Array<{ name: string; modifiedAt: Date }>> {
    const full = this.resolve(dir);
    const names = await fs.readdir(full).catch(() => [] as string[]);
    return Promise.all(
      names.map(async (name) => ({
        name,
        modifiedAt: (await fs.stat(path.join(full, name))).mtime,
      })),
    );
  }
}
