"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import type { AdminCategoryDto } from "@/shared/dto";
import type { CategoryInput } from "@/shared/schemas/admin";
import { SIZE_SET_LABELS } from "@/config/sizes";
import { CategoryForm } from "@/components/admin/category-form";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, errorMessage } from "@/lib/api-client";

/** Список категорий с числом товаров, добавление, правка в диалоге и удаление пустых. */
export function CategoriesManager({ categories }: { categories: AdminCategoryDto[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<AdminCategoryDto | null>(null);
  const [formKey, setFormKey] = useState(0);

  const create = async (input: CategoryInput) => {
    await api("/api/admin/categories", { method: "POST", body: input });
    toast.success(`Категория «${input.name}» добавлена`);
    setFormKey((key) => key + 1);
    router.refresh();
  };

  const update = async (input: CategoryInput) => {
    if (!editing) return;
    await api(`/api/admin/categories/${editing.id}`, { method: "PATCH", body: input });
    toast.success("Категория сохранена");
    setEditing(null);
    router.refresh();
  };

  const remove = async (category: AdminCategoryDto) => {
    try {
      await api(`/api/admin/categories/${category.id}`, { method: "DELETE" });
      toast.success(`Категория «${category.name}» удалена`);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Порядок</TableHead>
            <TableHead>Название</TableHead>
            <TableHead>Адрес</TableHead>
            <TableHead>Размеры</TableHead>
            <TableHead className="text-right">Товаров</TableHead>
            <TableHead className="text-right">Действия</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {categories.map((category) => {
            const deletable = !category.isSystem && category.productCount === 0;
            return (
              <TableRow key={category.id}>
                <TableCell>{category.sortOrder}</TableCell>
                <TableCell>
                  <span className="mr-2">{category.name}</span>
                  {category.isSystem && <Badge tone="muted">Системная</Badge>}
                </TableCell>
                <TableCell className="text-muted-foreground">{category.slug}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {SIZE_SET_LABELS[category.sizeSet]}
                </TableCell>
                <TableCell className="text-right">{category.productCount}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setEditing(category)}>
                      Изменить
                    </Button>
                    <ConfirmButton
                      title={`Удалить «${category.name}»?`}
                      description="Категория пустая, удаление не затронет товары."
                      confirmLabel="Удалить"
                      onConfirm={() => remove(category)}
                      disabled={!deletable}
                    >
                      Удалить
                    </ConfirmButton>
                  </div>
                  {!deletable && (
                    <p className="mt-1 text-right text-caption text-muted-foreground">
                      {category.isSystem ? "Системную не удалить" : "Удалить можно только пустую"}
                    </p>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <section
        aria-labelledby="new-category"
        className="mt-10 max-w-3xl border-t border-border pt-6"
      >
        <h2 id="new-category" className="mb-4 text-sm tracking-heading uppercase">
          Новая категория
        </h2>
        <CategoryForm key={formKey} submitLabel="Добавить категорию" onSubmit={create} />
      </section>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="top-1/2 left-1/2 max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-foreground p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <DialogTitle className="text-base tracking-heading uppercase">
              {editing?.name}
            </DialogTitle>
            <DialogClose className="text-xs tracking-caps uppercase underline underline-offset-4">
              Закрыть
            </DialogClose>
          </div>
          <DialogDescription className="sr-only">Правка категории</DialogDescription>
          {editing && <CategoryForm initial={editing} submitLabel="Сохранить" onSubmit={update} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
