"use client";

import { useState } from "react";
import type { AdminCategoryDto } from "@/shared/dto";
import { slugify } from "@/shared/lib/slug";
import { categorySchema } from "@/shared/schemas/admin";
import type { CategoryInput } from "@/shared/schemas/admin";
import { SIZE_SET_KEYS, SIZE_SET_LABELS } from "@/config/sizes";
import { FormError } from "@/components/auth/form-error";
import { FormField } from "@/components/common/form-field";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { useFormState } from "@/hooks/use-form-state";

/** Форма категории: адрес собирается из названия, пока его не правили руками. */
export function CategoryForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: AdminCategoryDto;
  submitLabel: string;
  onSubmit: (input: CategoryInput) => Promise<void>;
}) {
  const { formRef, field, handleSubmit, formError, pending, setValue } = useFormState(
    categorySchema,
    {
      name: initial?.name ?? "",
      slug: initial?.slug ?? "",
      sizeSet: initial?.sizeSet ?? "clothing",
      sortOrder: String(initial?.sortOrder ?? 0),
    },
  );
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const nameField = field("name");
  const slugField = field("slug");
  const sizeSetField = field("sizeSet");

  return (
    <form ref={formRef} onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <FormField
          label="Название"
          {...nameField}
          onChange={(event) => {
            nameField.onChange(event);
            if (!slugTouched) setValue("slug", slugify(event.target.value));
          }}
        />
        <FormField
          label="Адрес (slug)"
          hint={
            initial?.isSystem ? "У системной категории не меняется" : "Латиница, цифры и дефисы"
          }
          disabled={initial?.isSystem}
          autoCapitalize="none"
          spellCheck={false}
          {...slugField}
          onChange={(event) => {
            setSlugTouched(true);
            slugField.onChange(event);
          }}
        />
        <div>
          <label htmlFor="category-size-set" className="text-xs tracking-caps uppercase">
            Набор размеров
          </label>
          <NativeSelect
            id="category-size-set"
            className="mt-2"
            name="sizeSet"
            value={sizeSetField.value}
            disabled={Boolean(initial && initial.productCount > 0)}
            aria-invalid={sizeSetField.error ? true : undefined}
            onChange={(event) => setValue("sizeSet", event.target.value)}
          >
            {SIZE_SET_KEYS.map((key) => (
              <option key={key} value={key}>
                {SIZE_SET_LABELS[key]}
              </option>
            ))}
          </NativeSelect>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {sizeSetField.error ??
              (initial && initial.productCount > 0
                ? "Меняется только у пустой категории"
                : "Задаёт столбцы сетки остатков")}
          </p>
        </div>
        <FormField
          label="Порядок"
          type="number"
          inputMode="numeric"
          min={0}
          {...field("sortOrder")}
        />
      </div>
      <FormError message={formError} />
      <div>
        <Button type="submit" disabled={pending} aria-busy={pending}>
          {pending ? "Сохраняем…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
