"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import type { AdminProductDto } from "@/shared/dto";
import { slugify } from "@/shared/lib/slug";
import { productFormSchema } from "@/shared/schemas/admin";
import type { SizeSet } from "@/config/sizes";
import { FormError } from "@/components/auth/form-error";
import { FormField } from "@/components/common/form-field";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { ApiError, api, errorMessage } from "@/lib/api-client";

export interface CategoryOption {
  id: number;
  name: string;
  sizeSet: SizeSet;
}

interface Values {
  name: string;
  slug: string;
  description: string;
  price: string;
  categoryId: string;
  isNew: boolean;
}

type Errors = Partial<Record<keyof Values, string>>;

const DESCRIPTION_MAX = 2000;

const fromProduct = (product?: AdminProductDto): Values => ({
  name: product?.name ?? "",
  slug: product?.slug ?? "",
  description: product?.description ?? "",
  price: product?.priceRub ?? "",
  categoryId: product ? String(product.category.id) : "",
  isNew: product?.isNew ?? false,
});

const sameValues = (a: Values, b: Values) =>
  (Object.keys(a) as Array<keyof Values>).every((key) => a[key] === b[key]);

/**
 * Блок «Основное» (ТЗ 4.7). Новый товар после сохранения становится черновиком и открывается
 * на своей странице — там добавляются цвета, фото и размеры. Адрес собирается из названия
 * транслитерацией, пока его не правили руками.
 */
export function ProductBasicForm({
  categories,
  product,
  onSaved,
}: {
  categories: CategoryOption[];
  product?: AdminProductDto;
  onSaved?: (product: AdminProductDto) => void;
}) {
  const router = useRouter();
  const id = useId();
  const [saved, setSaved] = useState(() => fromProduct(product));
  const [values, setValues] = useState(saved);
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const dirty = !sameValues(values, saved);
  useUnsavedChanges(dirty);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setFormError(null);
  };

  const nextCategory = categories.find((c) => String(c.id) === values.categoryId);
  const sizeSetChanges =
    product &&
    nextCategory &&
    nextCategory.sizeSet !== product.category.sizeSet &&
    product.variants.length > 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const parsed = productFormSchema.safeParse(values);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]) as keyof Values;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }

    setPending(true);
    const body = { ...values, categoryId: Number(values.categoryId) };
    try {
      if (product) {
        const updated = await api<AdminProductDto>(`/api/admin/products/${product.id}`, {
          method: "PATCH",
          body,
        });
        const next = fromProduct(updated);
        setSaved(next);
        setValues(next);
        onSaved?.(updated);
        toast.success("Сохранено");
      } else {
        const created = await api<AdminProductDto>("/api/admin/products", { method: "POST", body });
        setSaved(values);
        toast.success("Черновик создан — добавьте цвета, фото и размеры");
        router.push(`/admin/products/${created.id}`);
      }
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      const next: Errors = {};
      for (const key of Object.keys(values) as Array<keyof Values>) {
        if (fields[key]?.[0]) next[key] = fields[key][0];
      }
      if (Object.keys(next).length > 0) setErrors(next);
      else setFormError(errorMessage(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <div className="grid gap-5 md:grid-cols-2">
        <FormField
          label="Название"
          value={values.name}
          error={errors.name}
          maxLength={120}
          onChange={(event) => {
            set("name", event.target.value);
            if (!slugTouched) set("slug", slugify(event.target.value));
          }}
        />
        <FormField
          label="Адрес (slug)"
          value={values.slug}
          error={errors.slug}
          hint={`/product/${values.slug || "…"}`}
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => {
            setSlugTouched(true);
            set("slug", event.target.value);
          }}
        />
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-4">
          <label htmlFor={`${id}-description`} className="text-xs tracking-caps uppercase">
            Описание
          </label>
          <span className="text-caption text-muted-foreground" aria-live="polite">
            {values.description.length} / {DESCRIPTION_MAX}
          </span>
        </div>
        <Textarea
          id={`${id}-description`}
          className="mt-2"
          rows={6}
          maxLength={DESCRIPTION_MAX}
          value={values.description}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={`${id}-description-hint`}
          onChange={(event) => set("description", event.target.value)}
        />
        <p
          id={`${id}-description-hint`}
          className={
            errors.description
              ? "mt-1.5 text-xs text-destructive"
              : "mt-1.5 text-xs text-muted-foreground"
          }
        >
          {errors.description ?? "Переносы строк сохраняются, HTML не допускается"}
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <FormField
          label="Цена, ₽"
          value={values.price}
          error={errors.price}
          inputMode="decimal"
          hint="Например, 4999 или 4999,50"
          onChange={(event) => set("price", event.target.value)}
        />
        <div>
          <label htmlFor={`${id}-category`} className="text-xs tracking-caps uppercase">
            Категория
          </label>
          <NativeSelect
            id={`${id}-category`}
            className="mt-2"
            value={values.categoryId}
            aria-invalid={errors.categoryId ? true : undefined}
            onChange={(event) => set("categoryId", event.target.value)}
          >
            <option value="">Выберите категорию</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </NativeSelect>
          <p
            className={
              errors.categoryId
                ? "mt-1.5 text-xs text-destructive"
                : "mt-1.5 text-xs text-muted-foreground"
            }
          >
            {errors.categoryId ??
              (sizeSetChanges
                ? "У новой категории другие размеры: размеры не из её набора снимутся с продажи"
                : "Определяет набор размеров")}
          </p>
        </div>
      </div>

      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm">
        <Switch checked={values.isNew} onCheckedChange={(checked) => set("isNew", checked)} />
        Показывать в «Новой коллекции» на главной
      </label>

      <FormError message={formError} />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          disabled={pending || (product !== undefined && !dirty)}
          aria-busy={pending}
        >
          {pending ? "Сохраняем…" : product ? "Сохранить" : "Создать черновик"}
        </Button>
        {dirty && product && (
          <span className="text-xs text-muted-foreground">Есть несохранённые изменения</span>
        )}
      </div>
    </form>
  );
}
