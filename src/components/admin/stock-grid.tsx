"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { AdminProductDto } from "@/shared/dto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { api, errorMessage } from "@/lib/api-client";

type Grid = Record<string, string>;

const key = (colorId: number, size: string) => `${colorId}:${size}`;

/** Ячейки сетки из вариантов: число — в продаже, пусто — нет (в том числе снятые с продажи). */
function gridOf(product: AdminProductDto): Grid {
  const grid: Grid = {};
  for (const color of product.colors) {
    for (const size of product.sizes) grid[key(color.id, size)] = "";
  }
  for (const variant of product.variants) {
    if (variant.isActive) grid[key(variant.colorId, variant.size)] = String(variant.stock);
  }
  return grid;
}

/**
 * Размеры и остатки (ТЗ 4.7): сетка «цвет × размер», столбцы — набор размеров категории.
 * Пустая ячейка — размера нет в продаже. Размер, который уже есть в заказах, не удаляется,
 * а снимается с продажи (история заказов сохраняется).
 */
export function StockGrid({
  product,
  onChange,
}: {
  product: AdminProductDto;
  onChange: (product: AdminProductDto) => void;
}) {
  const [saved, setSaved] = useState(() => gridOf(product));
  const [grid, setGrid] = useState(saved);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Цвета или категория поменялись в другом блоке — сетка перестраивается, введённое сохраняется
  const fresh = gridOf(product);
  const shapeChanged = Object.keys(fresh).join() !== Object.keys(saved).join();
  if (shapeChanged) {
    const merged = { ...fresh };
    for (const k of Object.keys(merged)) if (k in grid) merged[k] = grid[k];
    setSaved(fresh);
    setGrid(merged);
  }

  const dirty = Object.keys(grid).some((k) => grid[k] !== saved[k]);
  useUnsavedChanges(dirty);
  const invalid = Object.values(grid).some((v) => v !== "" && !/^\d{1,5}$/.test(v));
  const inactive = product.variants.filter((v) => !v.isActive).length;

  if (product.colors.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Сначала добавьте цвет — строки сетки по цветам.
      </p>
    );
  }

  const save = async () => {
    setPending(true);
    setError(null);
    const cells = product.colors.flatMap((color) =>
      product.sizes.map((size) => {
        const value = grid[key(color.id, size)];
        return { colorId: color.id, size, stock: value === "" ? null : Number(value) };
      }),
    );
    try {
      const updated = await api<AdminProductDto>(`/api/admin/products/${product.id}/variants`, {
        method: "PUT",
        body: { cells },
      });
      const next = gridOf(updated);
      setSaved(next);
      setGrid(next);
      onChange(updated);
      toast.success("Остатки сохранены");
    } catch (err) {
      setError(errorMessage(err));
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      <Table className="min-w-max">
        <TableHeader>
          <TableRow>
            <TableHead>Цвет</TableHead>
            {product.sizes.map((size) => (
              <TableHead key={size} className="text-center">
                {size}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {product.colors.map((color) => (
            <TableRow key={color.id}>
              <TableCell className="whitespace-nowrap">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="size-3 rounded-full border border-border"
                    style={{ backgroundColor: color.hex }}
                  />
                  {color.name}
                </span>
              </TableCell>
              {product.sizes.map((size) => {
                const k = key(color.id, size);
                const value = grid[k] ?? "";
                return (
                  <TableCell key={size} className="text-center">
                    <Input
                      aria-label={`${color.name}, ${size}: остаток`}
                      inputMode="numeric"
                      placeholder="—"
                      value={value}
                      aria-invalid={value !== "" && !/^\d{1,5}$/.test(value) ? true : undefined}
                      onChange={(event) =>
                        setGrid((prev) => ({ ...prev, [k]: event.target.value.trim() }))
                      }
                      className="mx-auto w-16 text-center"
                    />
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-3 text-xs text-muted-foreground">
        Число — остаток, пустая ячейка — размера нет в продаже.
        {inactive > 0 && ` Снято с продажи размеров из прошлых заказов: ${inactive}.`}
      </p>
      {invalid && <p className="mt-2 text-xs text-destructive">Остаток — целое число от 0</p>}
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      <div className="mt-4 flex items-center gap-3">
        <Button
          onClick={() => void save()}
          disabled={!dirty || invalid || pending}
          aria-busy={pending}
        >
          {pending ? "Сохраняем…" : "Сохранить остатки"}
        </Button>
        {dirty && (
          <span className="text-xs text-muted-foreground">Есть несохранённые изменения</span>
        )}
      </div>
    </div>
  );
}
