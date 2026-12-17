import { SLUG_MAX_LENGTH, SLUG_PATTERN } from "@/shared/lib/slug";
import { ORDER_STATUSES } from "@/config/order-status";
import { SIZE_SET_KEYS } from "@/config/sizes";
import type { SizeSet } from "@/config/sizes";
import { z } from "@/shared/schemas/zod";

export const PRODUCT_STATUSES = ["draft", "published", "archived"] as const;
export const ADMIN_PAGE_SIZE = 20;

const emptyToUndefined = (value: unknown) => (value === "" || value === null ? undefined : value);

const slug = z
  .string({ error: "Введите адрес" })
  .trim()
  .toLowerCase()
  .min(1, { error: "Введите адрес" })
  .max(SLUG_MAX_LENGTH, { error: `Не длиннее ${SLUG_MAX_LENGTH} символов` })
  .regex(SLUG_PATTERN, { error: "Только латиница, цифры и дефисы между словами" });

/** HTML в текстах не допускается: витрина выводит их как текст. */
const noHtml = (value: string) => !/<\/?[a-z!][^>]*>/i.test(value);

/** «4 999,50» → 499950 копеек. До двух знаков после запятой, больше нуля. */
export const priceRubSchema = z
  .string({ error: "Введите цену" })
  .transform((value) => value.replace(/\s/g, "").replace(",", "."))
  .pipe(
    z
      .string()
      .min(1, { error: "Введите цену" })
      .regex(/^\d{1,7}(\.\d{1,2})?$/, { error: "Цена в рублях, не больше 2 знаков после запятой" }),
  )
  .transform((value) => Math.round(Number(value) * 100))
  .refine((kop) => kop > 0, { error: "Цена должна быть больше 0" });

const id = z.coerce.number().int().positive();

export const productFormSchema = z.object({
  name: z
    .string({ error: "Введите название" })
    .trim()
    .min(2, { error: "Не короче 2 символов" })
    .max(120, { error: "Не длиннее 120 символов" }),
  slug,
  description: z
    .string()
    .trim()
    .max(2000, { error: "Не длиннее 2000 символов" })
    .refine(noHtml, { error: "HTML-теги не допускаются" }),
  price: priceRubSchema,
  categoryId: id.or(z.literal("").transform(() => 0)).refine((v) => v > 0, {
    error: "Выберите категорию",
  }),
  isNew: z.boolean().default(false),
});

/** Правка: статус меняется отдельно — черновик и архив здесь, публикация через /publish. */
export const productUpdateSchema = productFormSchema.partial().extend({
  status: z.enum(["draft", "archived"]).optional(),
});

export const colorsSchema = z.object({
  colors: z
    .array(
      z.object({
        id: id.optional(),
        name: z
          .string({ error: "Введите название цвета" })
          .trim()
          .min(1, { error: "Введите название цвета" })
          .max(40, { error: "Не длиннее 40 символов" }),
        hex: z
          .string()
          .trim()
          .regex(/^#[0-9a-fA-F]{6}$/, { error: "Цвет в формате #RRGGBB" })
          .transform((value) => value.toUpperCase()),
      }),
    )
    .max(20, { error: "Не больше 20 цветов" }),
});

export const variantsSchema = z.object({
  cells: z
    .array(
      z.object({
        colorId: id,
        size: z.string().trim().min(1).max(20),
        /** null — размера нет в продаже. */
        stock: z
          .number({ error: "Остаток — целое число" })
          .int({ error: "Остаток — целое число" })
          .min(0, { error: "Остаток не может быть меньше 0" })
          .max(99_999)
          .nullable(),
      }),
    )
    .max(500),
});

const optionalText = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());

export const imageUpdateSchema = z.object({
  alt: z
    .string({ error: "Опишите фото" })
    .trim()
    .min(1, { error: "Опишите фото" })
    .max(200, { error: "Не длиннее 200 символов" }),
  sourceUrl: z.preprocess(
    emptyToUndefined,
    z.url({ error: "Ссылка должна начинаться с http:// или https://" }).max(500).optional(),
  ),
  author: optionalText(120),
  license: optionalText(120),
});

export const imageReorderSchema = z.object({
  colorId: id,
  imageIds: z.array(id).min(1).max(50),
});

export const categorySchema = z.object({
  name: z
    .string({ error: "Введите название" })
    .trim()
    .min(1, { error: "Введите название" })
    .max(60, { error: "Не длиннее 60 символов" }),
  slug,
  sizeSet: z.enum(SIZE_SET_KEYS as [SizeSet, ...SizeSet[]], { error: "Выберите набор размеров" }),
  sortOrder: z.coerce.number({ error: "Порядок — число" }).int().min(0).max(9999).default(0),
});

export const categoryUpdateSchema = categorySchema.partial();

export const orderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, { error: "Неизвестный статус" }),
});

const page = z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1));

export const ADMIN_PRODUCT_SORTS = ["updated", "name", "price_asc", "price_desc"] as const;

export const adminProductQuerySchema = z.object({
  q: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  category: z.preprocess(emptyToUndefined, id.optional()),
  status: z.preprocess(emptyToUndefined, z.enum(PRODUCT_STATUSES).optional()),
  sort: z.preprocess(emptyToUndefined, z.enum(ADMIN_PRODUCT_SORTS).default("updated")),
  page,
});

export const adminOrderQuerySchema = z.object({
  status: z.preprocess(emptyToUndefined, z.enum(ORDER_STATUSES).optional()),
  /** Номер заказа или часть почты покупателя. */
  q: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  page,
});

export type ProductFormInput = z.infer<typeof productFormSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type ColorsInput = z.infer<typeof colorsSchema>;
export type VariantsInput = z.infer<typeof variantsSchema>;
export type ImageUpdateInput = z.infer<typeof imageUpdateSchema>;
export type ImageReorderInput = z.infer<typeof imageReorderSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
export type AdminProductQuery = z.infer<typeof adminProductQuerySchema>;
export type AdminOrderQuery = z.infer<typeof adminOrderQuerySchema>;
