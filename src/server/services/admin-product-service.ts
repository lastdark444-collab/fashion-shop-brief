import type { AdminProductDto, AdminProductListItemDto, PagedDto, UserDto } from "@/shared/dto";
import { ADMIN_PAGE_SIZE } from "@/shared/schemas/admin";
import type {
  AdminProductQuery,
  ColorsInput,
  ImageReorderInput,
  ImageUpdateInput,
  ProductFormInput,
  ProductUpdateInput,
  VariantsInput,
} from "@/shared/schemas/admin";
import { SIZE_SETS } from "@/config/sizes";
import { assertAdmin } from "@/server/auth/policy";
import type { TransactionRunner } from "@/server/db/transaction";
import { ProductReadiness } from "@/server/domain/product-readiness";
import { ConflictError, NotFoundError, ValidationError } from "@/server/errors";
import type { Clock } from "@/server/lib/clock";
import { dbTimestamp } from "@/server/lib/clock";
import { toAdminProductDto, toAdminProductListItemDto } from "@/server/mappers/admin-mapper";
import { groupBy } from "@/server/mappers/product-mapper";
import { ImageProcessingError } from "@/server/media/image-processor";
import type { ProductImageStore, StoredImage } from "@/server/media/product-image-store";
import { fileError, validateUploads } from "@/server/media/upload-validation";
import type { UploadFile } from "@/server/media/upload-validation";
import type {
  AdminProductRepository,
  CategoryRepository,
  ProductColorRepository,
  ProductImageRepository,
  VariantRepository,
} from "@/server/repositories/interfaces";
import type { CategoryRow, ProductColorRow, ProductRow } from "@/server/repositories/rows";

export const SLUG_TAKEN_MESSAGE = "Такой адрес уже занят";
const ORPHAN_AGE_MS = 60 * 60 * 1000;

const slugTaken = () => new ConflictError(SLUG_TAKEN_MESSAGE, { slug: [SLUG_TAKEN_MESSAGE] });

/**
 * Товары в админке (ТЗ 4.7). Каждый метод начинается с проверки роли (третий рубеж после
 * layout и route handler). Изменения нескольких таблиц — в транзакции; файлы фото пишутся
 * до транзакции и удаляются после неё, чтобы при откате на диске не оставалось мусора.
 * Опубликованный товар должен оставаться готовым: правка, после которой чек-лист не выполнен,
 * отклоняется с 409 — сначала снимите товар с публикации.
 */
export class AdminProductService {
  constructor(
    private readonly products: AdminProductRepository,
    private readonly categories: CategoryRepository,
    private readonly colors: ProductColorRepository,
    private readonly images: ProductImageRepository,
    private readonly variants: VariantRepository,
    private readonly imageStore: ProductImageStore,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  list(actor: UserDto | null, query: AdminProductQuery): PagedDto<AdminProductListItemDto> {
    assertAdmin(actor);
    const { rows, total } = this.products.list({
      q: query.q,
      categoryId: query.category,
      status: query.status,
      sort: query.sort,
      limit: ADMIN_PAGE_SIZE,
      offset: (query.page - 1) * ADMIN_PAGE_SIZE,
    });
    return {
      items: rows.map(toAdminProductListItemDto),
      total,
      page: query.page,
      pageSize: ADMIN_PAGE_SIZE,
      pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    };
  }

  get(actor: UserDto | null, id: number): AdminProductDto {
    assertAdmin(actor);
    return this.toDto(this.requireProduct(id));
  }

  create(actor: UserDto | null, input: ProductFormInput): AdminProductDto {
    assertAdmin(actor);
    this.requireCategory(input.categoryId);
    if (this.products.findBySlug(input.slug)) throw slugTaken();
    const product = this.products.create(
      {
        slug: input.slug,
        name: input.name,
        description: input.description,
        priceKop: input.price,
        categoryId: input.categoryId,
        isNew: input.isNew,
      },
      this.now(),
    );
    return this.toDto(product);
  }

  update(actor: UserDto | null, id: number, input: ProductUpdateInput): AdminProductDto {
    assertAdmin(actor);
    const product = this.requireProduct(id);
    if (input.slug && input.slug !== product.slug && this.products.findBySlug(input.slug)) {
      throw slugTaken();
    }
    const nextCategory =
      input.categoryId && input.categoryId !== product.category_id
        ? this.requireCategory(input.categoryId)
        : null;

    this.tx.run(() => {
      this.products.update(
        id,
        {
          slug: input.slug,
          name: input.name,
          description: input.description,
          priceKop: input.price,
          categoryId: input.categoryId,
          isNew: input.isNew,
        },
        this.now(),
      );
      // Новый набор размеров: размеры не из набора снимаются с продажи
      if (nextCategory) this.retireVariantsOutside(id, SIZE_SETS[nextCategory.size_set]);
      if (input.status && input.status !== product.status) {
        this.products.setStatus(id, input.status, this.now());
      }
      this.assertStillPublishable(id);
    });
    return this.toDto(this.requireProduct(id));
  }

  /**
   * Цвета товара целиком: с id — правка, без id — новый, отсутствующий в списке — удаление
   * (вместе с его фото и размерами). Цвет, который есть в заказах, удалить нельзя.
   */
  async setColors(actor: UserDto | null, id: number, input: ColorsInput): Promise<AdminProductDto> {
    assertAdmin(actor);
    this.requireProduct(id);
    const existing = new Map(this.colors.listByProduct(id).map((color) => [color.id, color]));

    const names = input.colors.map((c) => c.name.toLocaleLowerCase("ru"));
    if (new Set(names).size !== names.length) {
      throw new ValidationError("Названия цветов повторяются", {
        colors: ["У каждого цвета должно быть своё название"],
      });
    }
    for (const color of input.colors) {
      if (color.id !== undefined && !existing.has(color.id))
        throw new NotFoundError("Цвет не найден");
    }
    const keptIds = new Set(
      input.colors.map((c) => c.id).filter((v): v is number => v !== undefined),
    );
    const removed = [...existing.values()].filter((color) => !keptIds.has(color.id));
    for (const color of removed) {
      if (this.colors.hasOrders(color.id)) {
        throw new ConflictError(
          `Цвет «${color.name}» есть в заказах: его нельзя удалить, но можно снять размеры с продажи`,
        );
      }
    }
    const removedFiles = removed.flatMap((color) =>
      this.images.listByColor(color.id).map((image) => image.file_name),
    );

    this.tx.run(() => {
      for (const color of removed) this.colors.delete(color.id);
      input.colors.forEach((color, sortOrder) => {
        if (color.id === undefined) this.colors.create(id, { ...color, sortOrder });
        else this.colors.update(color.id, { name: color.name, hex: color.hex, sortOrder });
      });
      this.products.touch(id, this.now());
      this.assertStillPublishable(id);
    });
    await this.imageStore.removeMany(removedFiles);
    return this.toDto(this.requireProduct(id));
  }

  /**
   * Сетка «цвет × размер → остаток». Число — размер в продаже; null или отсутствие — нет в продаже:
   * вариант удаляется, а если он уже есть в заказах — получает is_active = 0 (история сохраняется).
   */
  setVariants(actor: UserDto | null, id: number, input: VariantsInput): AdminProductDto {
    assertAdmin(actor);
    const product = this.requireProduct(id);
    const category = this.requireCategory(product.category_id);
    const sizes: readonly string[] = SIZE_SETS[category.size_set];
    const colorIds = new Set(this.colors.listByProduct(id).map((color) => color.id));

    const wanted = new Map<string, number>();
    for (const cell of input.cells) {
      if (!colorIds.has(cell.colorId)) throw new ValidationError("Цвет не принадлежит товару");
      if (!sizes.includes(cell.size)) {
        throw new ValidationError(`Размера «${cell.size}» нет в наборе категории`);
      }
      if (cell.stock !== null) wanted.set(`${cell.colorId}:${cell.size}`, cell.stock);
    }

    this.tx.run(() => {
      for (const [key, stock] of wanted) {
        const [colorId, size] = splitKey(key);
        this.variants.upsert(id, colorId, size, stock);
      }
      for (const variant of this.variants.listByProduct(id)) {
        if (!wanted.has(`${variant.color_id}:${variant.size}`)) this.retireVariant(variant.id);
      }
      this.products.touch(id, this.now());
      this.assertStillPublishable(id);
    });
    return this.toDto(this.requireProduct(id));
  }

  /**
   * Загрузка фото цвета: проверка по содержимому и лимиты, обработка sharp → WebP трёх размеров
   * под сгенерированным UUID, затем строки в БД. Ошибка на любом шаге — записанные файлы удаляются.
   */
  async uploadImages(
    actor: UserDto | null,
    productId: number,
    colorId: number,
    files: UploadFile[],
  ): Promise<AdminProductDto> {
    assertAdmin(actor);
    const product = this.requireProduct(productId);
    const color = this.requireColor(productId, colorId);
    await this.cleanupOrphans();

    const existing = this.images.listByColor(colorId);
    validateUploads(files, existing.length);

    const stored: StoredImage[] = [];
    try {
      for (const file of files) {
        try {
          stored.push(await this.imageStore.store(file.data));
        } catch (error) {
          if (error instanceof ImageProcessingError) {
            throw fileError(`«${file.name}» не открывается как изображение`);
          }
          throw error;
        }
      }
      const nextOrder = existing.reduce((max, image) => Math.max(max, image.sort_order + 1), 0);
      this.tx.run(() => {
        stored.forEach((image, index) => {
          this.images.create({
            productId,
            colorId,
            fileName: image.fileName,
            alt: defaultAlt(product, color),
            sortOrder: nextOrder + index,
            width: image.width,
            height: image.height,
          });
        });
        this.products.touch(productId, this.now());
      });
    } catch (error) {
      await this.imageStore.removeMany(stored.map((image) => image.fileName));
      throw error;
    }
    return this.toDto(this.requireProduct(productId));
  }

  /** Порядок фото цвета: первое — на карточке, второе — при наведении. */
  reorderImages(
    actor: UserDto | null,
    productId: number,
    input: ImageReorderInput,
  ): AdminProductDto {
    assertAdmin(actor);
    this.requireColor(productId, input.colorId);
    const current = this.images.listByColor(input.colorId).map((image) => image.id);
    const sameSet =
      current.length === input.imageIds.length &&
      input.imageIds.every((id) => current.includes(id));
    if (!sameSet) throw new ValidationError("Список фото устарел, обновите страницу");

    this.tx.run(() => {
      input.imageIds.forEach((imageId, index) => this.images.setSortOrder(imageId, index));
      this.products.touch(productId, this.now());
    });
    return this.toDto(this.requireProduct(productId));
  }

  updateImage(actor: UserDto | null, imageId: number, input: ImageUpdateInput): AdminProductDto {
    assertAdmin(actor);
    const image = this.requireImage(imageId);
    this.tx.run(() => {
      this.images.update(imageId, {
        alt: input.alt,
        sourceUrl: input.sourceUrl ?? null,
        author: input.author ?? null,
        license: input.license ?? null,
      });
      this.products.touch(image.product_id, this.now());
    });
    return this.toDto(this.requireProduct(image.product_id));
  }

  async deleteImage(actor: UserDto | null, imageId: number): Promise<AdminProductDto> {
    assertAdmin(actor);
    const image = this.requireImage(imageId);
    this.tx.run(() => {
      this.images.delete(imageId);
      this.images
        .listByColor(image.color_id)
        .forEach((rest, index) => this.images.setSortOrder(rest.id, index));
      this.products.touch(image.product_id, this.now());
      this.assertStillPublishable(image.product_id);
    });
    await this.imageStore.remove(image.file_name);
    return this.toDto(this.requireProduct(image.product_id));
  }

  /** Публикация только по выполненному чек-листу. */
  publish(actor: UserDto | null, id: number): AdminProductDto {
    assertAdmin(actor);
    const product = this.requireProduct(id);
    this.readiness(product).assertReady();
    this.products.setStatus(id, "published", this.now());
    return this.toDto(this.requireProduct(id));
  }

  /** Снять с публикации или вернуть из архива — в черновик. */
  unpublish(actor: UserDto | null, id: number): AdminProductDto {
    assertAdmin(actor);
    this.requireProduct(id);
    this.products.setStatus(id, "draft", this.now());
    return this.toDto(this.requireProduct(id));
  }

  /**
   * Удаление вместе с файлами фото — только если товар никогда не заказывали.
   * Товар из заказов можно только архивировать: он пропадает с сайта, но остаётся в истории.
   */
  async delete(actor: UserDto | null, id: number): Promise<void> {
    assertAdmin(actor);
    this.requireProduct(id);
    if (this.products.hasOrders(id)) {
      throw new ConflictError("Товар есть в заказах: его нельзя удалить, только архивировать");
    }
    const files = this.images.listByProduct(id).map((image) => image.file_name);
    this.products.delete(id);
    await this.imageStore.removeMany(files);
  }

  /** Отдельная команда и очистка перед загрузкой: файлы, не привязанные к фото в БД. */
  async cleanupOrphans(): Promise<number> {
    try {
      return await this.imageStore.cleanupOrphans(
        new Set(this.images.allFileNames()),
        new Date(this.clock.now().getTime() - ORPHAN_AGE_MS),
      );
    } catch (error) {
      console.error("Очистка непривязанных фото не удалась:", error);
      return 0;
    }
  }

  private readiness(product: ProductRow): ProductReadiness {
    const colors = this.colors.listByProduct(product.id);
    const imagesByColor = groupBy(this.images.listByProduct(product.id), (image) => image.color_id);
    return new ProductReadiness({
      name: product.name,
      description: product.description,
      priceKop: product.price_kop,
      categoryId: this.categories.findById(product.category_id) ? product.category_id : null,
      colorIds: colors.map((color) => color.id),
      imageCountByColor: new Map(
        colors.map((color) => [color.id, imagesByColor.get(color.id)?.length ?? 0]),
      ),
      activeVariantCount: this.variants.listByProduct(product.id).filter((v) => v.is_active === 1)
        .length,
    });
  }

  /** Внутри транзакции: опубликованный товар после правки должен остаться готовым. */
  private assertStillPublishable(id: number): void {
    const product = this.requireProduct(id);
    if (product.status !== "published") return;
    const readiness = this.readiness(product);
    if (!readiness.ready) {
      throw new ConflictError(
        `Опубликованный товар должен оставаться готовым (${readiness.missing
          .map((item) => item.label.toLowerCase())
          .join(", ")}). Снимите его с публикации, чтобы сделать это изменение`,
      );
    }
  }

  private retireVariantsOutside(productId: number, sizes: readonly string[]): void {
    for (const variant of this.variants.listByProduct(productId)) {
      if (!sizes.includes(variant.size)) this.retireVariant(variant.id);
    }
  }

  /** Вариант из заказов не удаляется, а снимается с продажи. */
  private retireVariant(variantId: number): void {
    if (this.variants.isOrdered(variantId)) this.variants.setActive(variantId, false);
    else this.variants.delete(variantId);
  }

  private toDto(product: ProductRow): AdminProductDto {
    return toAdminProductDto({
      product,
      category: this.requireCategory(product.category_id),
      colors: this.colors.listByProduct(product.id),
      images: this.images.listByProduct(product.id),
      variants: this.variants.listByProduct(product.id),
      readiness: this.readiness(product).toDto(),
      hasOrders: this.products.hasOrders(product.id),
    });
  }

  private requireProduct(id: number): ProductRow {
    const product = this.products.findById(id);
    if (!product) throw new NotFoundError("Товар не найден");
    return product;
  }

  private requireCategory(id: number): CategoryRow {
    const category = this.categories.findById(id);
    if (!category) {
      throw new ValidationError("Категория не найдена", { categoryId: ["Выберите категорию"] });
    }
    return category;
  }

  private requireColor(productId: number, colorId: number): ProductColorRow {
    const color = this.colors.findById(colorId);
    if (!color || color.product_id !== productId) throw new NotFoundError("Цвет не найден");
    return color;
  }

  private requireImage(imageId: number) {
    const image = this.images.findById(imageId);
    if (!image) throw new NotFoundError("Фото не найдено");
    return image;
  }

  private now(): string {
    return dbTimestamp(this.clock.now());
  }
}

/** alt по умолчанию: «Кардиган из трикотажа, синий». */
export function defaultAlt(
  product: Pick<ProductRow, "name">,
  color: Pick<ProductColorRow, "name">,
) {
  return `${product.name}, ${color.name.toLocaleLowerCase("ru")}`;
}

function splitKey(key: string): [number, string] {
  const index = key.indexOf(":");
  return [Number(key.slice(0, index)), key.slice(index + 1)];
}
