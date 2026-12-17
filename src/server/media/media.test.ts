import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { productImageKey, productImageUrl } from "@/shared/lib/media";
import { slugify } from "@/shared/lib/slug";
import { LocalFileStorage, UnsafePathError } from "@/server/media/file-storage";
import { ProductImageStore } from "@/server/media/product-image-store";
import { detectImageType, validateUploads } from "@/server/media/upload-validation";
import { MemoryFileStorage, fakeImageProcessor, sampleFiles } from "@/server/testing/test-utils";

describe("проверка загрузок по содержимому", () => {
  it("узнаёт JPG, PNG и WebP по сигнатуре, остальное — нет", () => {
    expect(detectImageType(sampleFiles.jpeg())).toBe("jpeg");
    expect(detectImageType(sampleFiles.png())).toBe("png");
    expect(detectImageType(Buffer.from("RIFF\0\0\0\0WEBPVP8 "))).toBe("webp");
    expect(detectImageType(sampleFiles.fakeJpeg())).toBeNull();
    expect(detectImageType(Buffer.from("GIF89a"))).toBeNull();
  });

  it("лимиты: файлы есть, не больше 8 на цвет", () => {
    expect(() => validateUploads([], 0)).toThrow(/Выберите файлы/);
    expect(() => validateUploads([{ name: "a.jpg", data: sampleFiles.jpeg() }], 8)).toThrow(
      /не больше 8/,
    );
    expect(() => validateUploads([{ name: "a.jpg", data: sampleFiles.jpeg() }], 7)).not.toThrow();
  });
});

describe("LocalFileStorage", () => {
  let root: string;
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it("пишет и читает в своём каталоге; выйти из него нельзя", async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "seam-uploads-"));
    const storage = new LocalFileStorage(root);
    await storage.save("products/a.webp", Buffer.from("x"));
    expect((await storage.read("products/a.webp"))?.toString()).toBe("x");
    expect(await storage.read("products/none.webp")).toBeNull();

    for (const key of [
      "../secret",
      "products/../../etc/passwd",
      "/etc/passwd",
      "products\\..\\x",
      "C:/x",
    ]) {
      expect(() => storage.resolve(key)).toThrow(UnsafePathError);
    }
    await storage.remove("products/a.webp");
    expect(await storage.read("products/a.webp")).toBeNull();
  });
});

describe("ProductImageStore", () => {
  it("три размера под одним UUID, удаление и очистка непривязанных файлов", async () => {
    const storage = new MemoryFileStorage();
    const store = new ProductImageStore(storage, fakeImageProcessor);
    const kept = await store.store(sampleFiles.jpeg());
    const orphan = await store.store(sampleFiles.png());
    expect(kept.fileName).toMatch(/^[0-9a-f-]{36}\.webp$/);
    expect(storage.files.size).toBe(6);

    const future = new Date(Date.now() + 60_000);
    expect(await store.cleanupOrphans(new Set([kept.fileName]), future)).toBe(3);
    expect([...storage.files.keys()].every((key) => key.includes(kept.fileName.slice(0, 36)))).toBe(
      true,
    );
    // Свежие файлы не трогаем
    expect(await store.cleanupOrphans(new Set(), new Date(0))).toBe(0);
    expect(orphan.fileName).not.toBe(kept.fileName);
  });

  it("пути и адреса строит код из имени файла", () => {
    expect(productImageKey("abc.webp", "card")).toBe("products/abc-800.webp");
    expect(productImageUrl("abc.webp", "thumb")).toBe("/media/products/abc-200.webp");
    expect(productImageUrl("abc.webp")).toBe("/media/products/abc.webp");
  });
});

describe("slugify", () => {
  it("транслитерирует русский текст в адрес", () => {
    expect(slugify("Пальто из шерсти")).toBe("palto-iz-shersti");
    expect(slugify("  Ботинки «Челси» — 2026!  ")).toBe("botinki-chelsi-2026");
    expect(slugify("Ёжик в тумане")).toBe("yozhik-v-tumane");
  });
});
