import { randomUUID } from "node:crypto";
import type { UserDto } from "@/shared/dto";
import { createContainer } from "@/server/container";
import { openDatabase } from "@/server/db/connection";
import type { Db } from "@/server/db/connection";
import { seedDemoProducts } from "@/server/db/demo";
import { seedCategories } from "@/server/db/seed";
import type { Clock } from "@/server/lib/clock";
import type { PasswordHasher } from "@/server/lib/password-hasher";
import type { MailMessage, MailSender } from "@/server/mail/mail-sender";
import type { FileStorage } from "@/server/media/file-storage";
import { ImageProcessingError } from "@/server/media/image-processor";
import type { ImageProcessor, ProcessedImage } from "@/server/media/image-processor";
import { detectImageType } from "@/server/media/upload-validation";

/** Быстрый «хешер» для тестов: bcrypt здесь только замедлял бы прогон. */
export const fakeHasher: PasswordHasher = {
  hash: async (password) => `hashed:${password}`,
  verify: async (password, hash) => hash === `hashed:${password}`,
};

/** Почта в тестах: письма складываются в массив, отправку можно «сломать». */
export class FakeMailSender implements MailSender {
  readonly sent: MailMessage[] = [];
  /** true — send бросает ошибку, как недоступный SMTP-сервер. */
  failing = false;

  async send(message: MailMessage): Promise<void> {
    if (this.failing) throw new Error("SMTP недоступен");
    this.sent.push(message);
  }

  /** Код из последнего письма на адрес. */
  lastCodeFor(email: string): string {
    const message = this.sent.findLast((m) => m.to === email);
    const code = message?.text.match(/Ваш код: (\d+)/)?.[1];
    if (!code) throw new Error(`Нет письма с кодом для ${email}`);
    return code;
  }
}

export function fixedClock(iso: string): Clock & { set(iso: string): void } {
  let current = new Date(iso);
  return {
    now: () => new Date(current),
    set: (next) => {
      current = new Date(next);
    },
  };
}

/** Файлы в памяти: тесты не пишут на диск. */
export class MemoryFileStorage implements FileStorage {
  readonly files = new Map<string, { data: Buffer; modifiedAt: Date }>();

  async save(key: string, data: Buffer): Promise<void> {
    this.files.set(key, { data, modifiedAt: new Date() });
  }

  async read(key: string): Promise<Buffer | null> {
    return this.files.get(key)?.data ?? null;
  }

  async remove(key: string): Promise<void> {
    this.files.delete(key);
  }

  async list(dir: string): Promise<Array<{ name: string; modifiedAt: Date }>> {
    return [...this.files.entries()]
      .filter(([key]) => key.startsWith(`${dir}/`))
      .map(([key, file]) => ({ name: key.slice(dir.length + 1), modifiedAt: file.modifiedAt }));
  }
}

/**
 * Обработка без sharp: «изображение» — любой буфер с сигнатурой JPG/PNG/WebP,
 * остальное не открывается, как у настоящего обработчика.
 */
export const fakeImageProcessor: ImageProcessor = {
  async process(input: Buffer): Promise<ProcessedImage> {
    if (!detectImageType(input)) throw new ImageProcessingError();
    const variant = (width: number) => ({
      buffer: Buffer.from(`webp-${width}`),
      width,
      height: width * 1.25,
    });
    return { full: variant(1600), card: variant(800), thumb: variant(200) };
  },
};

/** Минимальные «файлы» с нужной сигнатурой для тестов загрузки. */
export const sampleFiles = {
  jpeg: () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]),
  png: () =>
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(64),
    ]),
  /** Текст с расширением .jpg — должен отклоняться по содержимому. */
  fakeJpeg: () => Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
};

/**
 * Чистая БД в памяти: 5 категорий и (по умолчанию) 24 опубликованных демо-товара,
 * собранный контейнер, фейковая почта (`mail`) и хранилище файлов в памяти (`storage`).
 */
export function createTestContainer(options: { clock?: Clock; demo?: boolean } = {}) {
  const db = openDatabase(":memory:");
  seedCategories(db);
  if (options.demo ?? true) {
    seedDemoProducts(db, () => ({ fileName: `${randomUUID()}.webp`, width: 1600, height: 2000 }));
  }
  const mail = new FakeMailSender();
  const storage = new MemoryFileStorage();
  // Предсказуемые и всегда разные коды: 100001, 100002… Случайность проверяет тест generateNumericCode
  let issued = 0;
  const container = createContainer(db, {
    hasher: fakeHasher,
    mailSender: mail,
    codeSecret: "test-email-code-secret",
    fileStorage: storage,
    imageProcessor: fakeImageProcessor,
    clock: options.clock,
    generateCode: () => String(100_001 + issued++),
  });
  return { ...container, mail, storage };
}

export type TestContainer = ReturnType<typeof createTestContainer>;

/** Администратор (как из seed): роль admin, почта подтверждена. */
export function createAdmin(container: TestContainer, email = "admin@example.com"): UserDto {
  const row = container.repositories.users.createVerified({
    email,
    name: "Администратор",
    passwordHash: "hashed:admin-password",
    role: "admin",
    verifiedAt: "2026-10-01T10:00:00.000Z",
  });
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

/** Полная регистрация: письмо с кодом, ввод кода, сессия. Возвращает подтверждённого пользователя. */
export async function registerUser(container: TestContainer, email = "anna@example.com") {
  await container.authService.register({ email, name: "Анна", password: "password123" });
  const code = container.mail.lastCodeFor(email);
  return container.authService.verifyEmail({ email, code }).user;
}

interface VariantPick {
  id: number;
  stock: number;
  price_kop: number;
  product_id: number;
}

/** Первый вариант с остатком не меньше `minStock` (и опционально с другим товаром). */
export function pickVariant(db: Db, minStock = 1, excludeProductId = 0): VariantPick {
  const row = db
    .prepare<[number, number], VariantPick>(
      `SELECT v.id, v.stock, p.price_kop, p.id AS product_id
       FROM product_variants v JOIN products p ON p.id = v.product_id
       WHERE v.stock >= ? AND p.id != ? ORDER BY v.id LIMIT 1`,
    )
    .get(minStock, excludeProductId);
  if (!row) throw new Error(`Нет варианта с остатком >= ${minStock}`);
  return row;
}

export function pickSoldOutVariant(db: Db): { id: number } {
  const row = db
    .prepare<[], { id: number }>("SELECT id FROM product_variants WHERE stock = 0 LIMIT 1")
    .get();
  if (!row) throw new Error("Нет распроданных вариантов");
  return row;
}

export function stockOf(db: Db, variantId: number): number {
  return (
    db
      .prepare<[number], { stock: number }>("SELECT stock FROM product_variants WHERE id = ?")
      .get(variantId)?.stock ?? -1
  );
}
