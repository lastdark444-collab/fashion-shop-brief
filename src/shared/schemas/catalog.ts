import { z } from "@/shared/schemas/zod";

export const PRODUCT_SORTS = ["new", "price_asc", "price_desc"] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const DEFAULT_PAGE_SIZE = 24;
export const MAX_PAGE_SIZE = 48;

/** `size=S&size=M` и `size=S,M` дают одно и то же. */
const stringList = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === "") return undefined;
    const raw = Array.isArray(value) ? value : [value];
    const items = raw
      .flatMap((item) => String(item).split(","))
      .map((item) => item.trim())
      .filter(Boolean);
    return items.length > 0 ? [...new Set(items)] : undefined;
  },
  z.array(z.string().max(40)).max(20).optional(),
);

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const priceRub = z.preprocess(
  emptyToUndefined,
  z.coerce
    .number({ error: "Цена должна быть числом" })
    .int({ error: "Цена должна быть целым числом" })
    .min(0, { error: "Цена не может быть отрицательной" })
    .max(10_000_000)
    .optional(),
);

/** Query-параметры каталога (цены в рублях, как в URL). */
export const productQuerySchema = z
  .object({
    category: z.preprocess(emptyToUndefined, z.string().max(40).optional()),
    collection: z.preprocess(emptyToUndefined, z.string().max(40).optional()),
    size: stringList,
    color: stringList,
    minPrice: priceRub,
    maxPrice: priceRub,
    sort: z.preprocess(emptyToUndefined, z.enum(PRODUCT_SORTS).default("new")),
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
    pageSize: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
    ),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    error: "Минимальная цена больше максимальной",
    path: ["minPrice"],
  });

export type ProductQuery = z.infer<typeof productQuerySchema>;

export type RawSearchParams = Record<string, string | string[] | undefined>;

/**
 * Мягкий разбор query страницы каталога: неверные параметры отбрасываются,
 * остальные фильтры продолжают работать (для API — строгий parseInput).
 */
export function parseCatalogParams(raw: RawSearchParams): ProductQuery {
  const input: RawSearchParams = { ...raw };
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = productQuerySchema.safeParse(input);
    if (result.success) return result.data;
    for (const issue of result.error.issues) delete input[String(issue.path[0] ?? "")];
  }
  return productQuerySchema.parse({});
}

/** URLSearchParams → объект, где повторяющиеся ключи собраны в массив. */
export function searchParamsToObject(params: URLSearchParams): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    result[key] = values.length > 1 ? values : values[0];
  }
  return result;
}
