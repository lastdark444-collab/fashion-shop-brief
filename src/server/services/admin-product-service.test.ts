import { beforeEach, describe, expect, it } from "vitest";
import type { AdminProductDto, UserDto } from "@/shared/dto";
import { productFormSchema } from "@/shared/schemas/admin";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { UPLOAD_LIMITS } from "@/server/media/upload-validation";
import type { UploadFile } from "@/server/media/upload-validation";
import {
  createAdmin,
  createTestContainer,
  pickVariant,
  registerUser,
  sampleFiles,
} from "@/server/testing/test-utils";
import type { TestContainer } from "@/server/testing/test-utils";

const form = (overrides: Record<string, unknown> = {}) =>
  productFormSchema.parse({
    name: "Пальто из шерсти",
    slug: "palto-iz-shersti",
    description: "Прямой крой, шерсть с кашемиром.",
    price: "12 999,50",
    categoryId: 1,
    isNew: true,
    ...overrides,
  });

const jpg = (name = "photo.jpg"): UploadFile => ({ name, data: sampleFiles.jpeg() });

describe("AdminProductService", () => {
  let c: TestContainer;
  let admin: UserDto;
  const service = () => c.adminProductService;

  beforeEach(() => {
    c = createTestContainer({ demo: false });
    admin = createAdmin(c);
  });

  /** Черновик с одним цветом и размером, без фото. */
  const draft = async (): Promise<AdminProductDto> => {
    const product = service().create(admin, form());
    const withColor = await service().setColors(admin, product.id, {
      colors: [{ name: "Чёрный", hex: "#111111" }],
    });
    return service().setVariants(admin, product.id, {
      cells: [{ colorId: withColor.colors[0].id, size: "M", stock: 3 }],
    });
  };

  describe("права: проверка роли в сервисе", () => {
    it("покупатель и гость получают 403 на любое действие", async () => {
      const customer = await registerUser(c);
      for (const actor of [customer, null]) {
        expect(() => service().list(actor, { sort: "updated", page: 1 })).toThrow(ForbiddenError);
        expect(() => service().create(actor, form())).toThrow(ForbiddenError);
        expect(() => c.adminCategoryService.list(actor)).toThrow(ForbiddenError);
        expect(() => c.adminOrderService.list(actor, { page: 1 })).toThrow(ForbiddenError);
        expect(() => c.adminUserService.list(actor)).toThrow(ForbiddenError);
        expect(() => c.adminDashboardService.get(actor)).toThrow(ForbiddenError);
        await expect(service().uploadImages(actor, 1, 1, [jpg()])).rejects.toBeInstanceOf(
          ForbiddenError,
        );
      }
    });
  });

  describe("создание и правка", () => {
    it("новый товар — черновик; цена с копейками, slug уникален", () => {
      const product = service().create(admin, form());
      expect(product).toMatchObject({ status: "draft", isNew: true, priceRub: "12999,50" });
      expect(product.price.amountKop).toBe(1_299_950);

      const error = (() => {
        try {
          service().create(admin, form());
        } catch (e) {
          return e;
        }
      })();
      expect(error).toBeInstanceOf(ConflictError);
      expect((error as ConflictError).fields.slug).toBeDefined();
    });

    it("Zod: HTML в описании и цена с тремя знаками после запятой отклоняются", () => {
      expect(
        productFormSchema.safeParse({ ...form(), price: "10,999", categoryId: 1 }).success,
      ).toBe(false);
      expect(
        productFormSchema.safeParse({ ...form(), price: "100", description: "<b>жирно</b>" })
          .success,
      ).toBe(false);
    });

    it("смена категории на другой набор размеров снимает старые размеры с продажи", async () => {
      const product = await draft();
      const shoes = c.repositories.categories.findBySlug("shoes");
      const updated = service().update(admin, product.id, { categoryId: shoes?.id });
      expect(updated.sizes[0]).toBe("36");
      expect(updated.variants).toEqual([]);
    });
  });

  describe("публикация по чек-листу", () => {
    it("без фото опубликовать нельзя: 409 и чек-лист показывает, чего не хватает", async () => {
      const product = await draft();
      expect(product.readiness.ready).toBe(false);
      expect(product.readiness.items.filter((i) => !i.done).map((i) => i.key)).toEqual(["photos"]);
      expect(() => service().publish(admin, product.id)).toThrow(ConflictError);
    });

    it("после загрузки фото — публикуется, появляется в каталоге; снятый с публикации пропадает", async () => {
      const product = await draft();
      await service().uploadImages(admin, product.id, product.colors[0].id, [jpg()]);
      expect(service().publish(admin, product.id).status).toBe("published");
      expect(c.catalogService.getProduct(product.slug).id).toBe(product.id);
      expect(c.catalogService.getNewCollection(4).map((p) => p.id)).toContain(product.id);

      service().unpublish(admin, product.id);
      expect(() => c.catalogService.getProduct(product.slug)).toThrow(NotFoundError);
    });

    it("опубликованный товар должен оставаться готовым: удалить последнее фото нельзя", async () => {
      const product = await draft();
      const withPhoto = await service().uploadImages(admin, product.id, product.colors[0].id, [
        jpg(),
      ]);
      service().publish(admin, product.id);
      await expect(
        service().deleteImage(admin, withPhoto.colors[0].images[0].id),
      ).rejects.toBeInstanceOf(ConflictError);
      expect(c.storage.files.size).toBe(3);
    });
  });

  describe("загрузка фото", () => {
    it("пишет WebP трёх размеров под UUID и строку с alt «название, цвет»", async () => {
      const product = await draft();
      const updated = await service().uploadImages(admin, product.id, product.colors[0].id, [
        jpg("../../etc/passwd.jpg"),
      ]);
      const [image] = updated.colors[0].images;

      expect(image.alt).toBe("Пальто из шерсти, чёрный");
      expect(image.url).toMatch(/^\/media\/products\/[0-9a-f-]{36}\.webp$/);
      expect(image.thumbUrl).toMatch(/-200\.webp$/);
      expect([...c.storage.files.keys()].sort()).toEqual(
        [image.url, image.cardUrl, image.thumbUrl].map((u) => u.replace("/media/", "")).sort(),
      );
      // Имя файла пользователя в файловую систему не попадает
      expect([...c.storage.files.keys()].some((key) => key.includes("passwd"))).toBe(false);
    });

    it("не-изображение с расширением .jpg отклоняется по содержимому, файлы не пишутся", async () => {
      const product = await draft();
      const error = await service()
        .uploadImages(admin, product.id, product.colors[0].id, [
          { name: "virus.jpg", data: sampleFiles.fakeJpeg() },
        ])
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).fields.files?.[0]).toMatch(/не изображение/);
      expect(c.storage.files.size).toBe(0);
    });

    it("файл больше 10 МБ отклоняется", async () => {
      const product = await draft();
      const big = Buffer.concat([sampleFiles.jpeg(), Buffer.alloc(UPLOAD_LIMITS.maxFileBytes)]);
      await expect(
        service().uploadImages(admin, product.id, product.colors[0].id, [
          { name: "big.jpg", data: big },
        ]),
      ).rejects.toThrow(/больше 10 МБ/);
    });

    it("не больше 8 фото на цвет", async () => {
      const product = await draft();
      const colorId = product.colors[0].id;
      await service().uploadImages(
        admin,
        product.id,
        colorId,
        Array.from({ length: 8 }, () => jpg()),
      );
      await expect(service().uploadImages(admin, product.id, colorId, [jpg()])).rejects.toThrow(
        /не больше 8 фото/,
      );
    });

    it("порядок меняется; удаление убирает файлы", async () => {
      const product = await draft();
      const colorId = product.colors[0].id;
      const two = await service().uploadImages(admin, product.id, colorId, [
        jpg("a.jpg"),
        jpg("b.jpg"),
      ]);
      const [first, second] = two.colors[0].images;

      const reordered = service().reorderImages(admin, product.id, {
        colorId,
        imageIds: [second.id, first.id],
      });
      expect(reordered.colors[0].images.map((i) => i.id)).toEqual([second.id, first.id]);

      const afterDelete = await service().deleteImage(admin, second.id);
      expect(afterDelete.colors[0].images.map((i) => [i.id, i.sortOrder])).toEqual([[first.id, 0]]);
      expect(c.storage.files.size).toBe(3);
    });
  });

  describe("удаление и архив", () => {
    it("товар без заказов удаляется вместе с файлами фото", async () => {
      const product = await draft();
      await service().uploadImages(admin, product.id, product.colors[0].id, [jpg()]);
      await service().delete(admin, product.id);
      expect(() => service().get(admin, product.id)).toThrow(NotFoundError);
      expect(c.storage.files.size).toBe(0);
    });

    it("товар с заказами только архивируется; размер из заказов снимается с продажи, а не удаляется", async () => {
      const shop = createTestContainer();
      const shopAdmin = createAdmin(shop);
      const customer = await registerUser(shop);
      const variant = pickVariant(shop.db, 1);
      shop.cartService.addItem(customer.id, { variantId: variant.id, quantity: 1 });
      shop.orderService.checkout(customer.id);

      await expect(shop.adminProductService.delete(shopAdmin, variant.product_id)).rejects.toThrow(
        /только архивировать/,
      );

      const product = shop.adminProductService.get(shopAdmin, variant.product_id);
      const cells = product.variants
        .filter((v) => v.isActive)
        .map((v) => ({
          colorId: v.colorId,
          size: v.size,
          stock: v.id === variant.id ? null : v.stock,
        }));
      shop.adminProductService.setVariants(shopAdmin, product.id, { cells });
      const after = shop.adminProductService.get(shopAdmin, product.id);
      expect(after.variants.find((v) => v.id === variant.id)?.isActive).toBe(false);

      const archived = shop.adminProductService.update(shopAdmin, product.id, {
        status: "archived",
      });
      expect(archived.status).toBe("archived");
      expect(shop.orderService.getOrder(customer.id, 1).items[0].name).toBe(product.name);
    });

    it("цвет из заказов удалить нельзя", async () => {
      const shop = createTestContainer();
      const shopAdmin = createAdmin(shop);
      const customer = await registerUser(shop);
      const variant = pickVariant(shop.db, 1);
      shop.cartService.addItem(customer.id, { variantId: variant.id, quantity: 1 });
      shop.orderService.checkout(customer.id);

      const product = shop.adminProductService.get(shopAdmin, variant.product_id);
      const kept = product.colors.filter((color) =>
        product.variants.every((v) => v.id !== variant.id || v.colorId !== color.id),
      );
      await expect(
        shop.adminProductService.setColors(shopAdmin, product.id, {
          colors: kept.map(({ id, name, hex }) => ({ id, name, hex })),
        }),
      ).rejects.toThrow(/есть в заказах/);
    });
  });
});
