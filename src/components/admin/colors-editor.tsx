"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import type { AdminColorDto, AdminProductDto } from "@/shared/dto";
import { COLOR_PALETTE } from "@/config/colors";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { PhotoManager } from "@/components/admin/photo-manager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { ApiError, api, errorMessage } from "@/lib/api-client";

type ColorEntry = { id?: number; name: string; hex: string };

const HEX = /^#[0-9a-fA-F]{6}$/;

/**
 * Цвета и фото (ТЗ 4.7): цвет из палитры или свой (название и HEX), у каждого цвета — свои фото.
 * Список цветов сохраняется целиком (PUT /colors): правка, добавление, удаление и порядок.
 */
export function ColorsEditor({
  product,
  onChange,
}: {
  product: AdminProductDto;
  onChange: (product: AdminProductDto) => void;
}) {
  const [pending, setPending] = useState(false);
  const entries = (colors: AdminColorDto[]): ColorEntry[] =>
    colors.map(({ id, name, hex }) => ({ id, name, hex }));

  const save = async (colors: ColorEntry[], success: string) => {
    setPending(true);
    try {
      onChange(
        await api<AdminProductDto>(`/api/admin/products/${product.id}/colors`, {
          method: "PUT",
          body: { colors },
        }),
      );
      toast.success(success);
      return true;
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      toast.error(fields.colors?.[0] ?? errorMessage(error));
      return false;
    } finally {
      setPending(false);
    }
  };

  const current = entries(product.colors);
  const used = new Set(product.colors.map((c) => c.name.toLocaleLowerCase("ru")));

  const move = (index: number, delta: number) => {
    const next = [...current];
    const [moved] = next.splice(index, 1);
    next.splice(index + delta, 0, moved);
    void save(next, "Порядок цветов сохранён");
  };

  return (
    <div className="grid gap-6">
      {product.colors.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Добавьте хотя бы один цвет — у каждого цвета свои фото и размеры.
        </p>
      )}

      {product.colors.map((color, index) => (
        <section
          key={color.id}
          aria-label={`Цвет ${color.name}`}
          className="border border-border p-4"
        >
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <ColorFields
              color={color}
              disabled={pending}
              onSave={(entry) =>
                save(
                  current.map((c) => (c.id === color.id ? { ...entry, id: color.id } : c)),
                  "Цвет сохранён",
                )
              }
            />
            <div className="flex">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`«${color.name}» выше`}
                disabled={pending || index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp aria-hidden strokeWidth={1.5} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`«${color.name}» ниже`}
                disabled={pending || index === product.colors.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown aria-hidden strokeWidth={1.5} />
              </Button>
            </div>
            <ConfirmButton
              className="ml-auto"
              title={`Удалить цвет «${color.name}»?`}
              description="Вместе с цветом удалятся его фото и размеры. Если цвет есть в заказах, удалить его нельзя."
              confirmLabel="Удалить цвет"
              disabled={pending}
              onConfirm={() =>
                void save(
                  current.filter((c) => c.id !== color.id),
                  `Цвет «${color.name}» удалён`,
                )
              }
            >
              Удалить цвет
            </ConfirmButton>
          </div>
          {index === 0 && (
            <p className="mb-3 text-xs text-muted-foreground">
              Первый цвет — основной: его первое фото стоит на карточке, второе — при наведении.
            </p>
          )}
          <PhotoManager productId={product.id} color={color} onChange={onChange} />
        </section>
      ))}

      <AddColor
        used={used}
        disabled={pending}
        onAdd={(entry) => save([...current, entry], `Цвет «${entry.name}» добавлен`)}
      />
    </div>
  );
}

/** Название и HEX цвета: «Сохранить» появляется, когда есть изменения. */
function ColorFields({
  color,
  disabled,
  onSave,
}: {
  color: AdminColorDto;
  disabled: boolean;
  onSave: (entry: ColorEntry) => Promise<boolean>;
}) {
  const id = useId();
  const [name, setName] = useState(color.name);
  const [hex, setHex] = useState(color.hex);
  const dirty = name !== color.name || hex.toUpperCase() !== color.hex;
  const valid = name.trim().length > 0 && HEX.test(hex);
  useUnsavedChanges(dirty);

  return (
    <>
      <span
        aria-hidden
        className="size-11 shrink-0 rounded-sm border border-border"
        style={{ backgroundColor: HEX.test(hex) ? hex : color.hex }}
      />
      <div className="min-w-40 flex-1">
        <label htmlFor={`${id}-name`} className="text-caption tracking-caps uppercase">
          Цвет
        </label>
        <Input
          id={`${id}-name`}
          className="mt-1"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="w-32">
        <label htmlFor={`${id}-hex`} className="text-caption tracking-caps uppercase">
          HEX
        </label>
        <Input
          id={`${id}-hex`}
          className="mt-1"
          value={hex}
          maxLength={7}
          aria-invalid={!HEX.test(hex) ? true : undefined}
          onChange={(e) => setHex(e.target.value)}
        />
      </div>
      {dirty && (
        <Button
          disabled={disabled || !valid}
          onClick={() => void onSave({ name: name.trim(), hex })}
        >
          Сохранить
        </Button>
      )}
    </>
  );
}

/** Добавление цвета: 13 готовых из палитры или свой (название и HEX). */
function AddColor({
  used,
  disabled,
  onAdd,
}: {
  used: Set<string>;
  disabled: boolean;
  onAdd: (entry: ColorEntry) => Promise<boolean>;
}) {
  const id = useId();
  const [name, setName] = useState("");
  const [hex, setHex] = useState("#");
  const customValid =
    name.trim().length > 0 && HEX.test(hex) && !used.has(name.trim().toLocaleLowerCase("ru"));

  return (
    <section aria-labelledby={`${id}-title`} className="border-t border-border pt-4">
      <h3 id={`${id}-title`} className="text-xs tracking-caps uppercase">
        Добавить цвет
      </h3>
      <ul className="mt-3 flex flex-wrap gap-2">
        {COLOR_PALETTE.map((color) => {
          const taken = used.has(color.name.toLocaleLowerCase("ru"));
          return (
            <li key={color.key}>
              <Button
                variant="outline"
                disabled={disabled || taken}
                onClick={() => void onAdd({ name: color.name, hex: color.hex })}
                className="tracking-normal normal-case"
              >
                <span
                  aria-hidden
                  className="size-4 rounded-full border border-border"
                  style={{ backgroundColor: color.hex }}
                />
                {color.name}
              </Button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-40 flex-1 md:max-w-xs">
          <label htmlFor={`${id}-name`} className="text-caption tracking-caps uppercase">
            Свой цвет
          </label>
          <Input
            id={`${id}-name`}
            className="mt-1"
            placeholder="Например, Графит"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="w-32">
          <label htmlFor={`${id}-hex`} className="text-caption tracking-caps uppercase">
            HEX
          </label>
          <Input
            id={`${id}-hex`}
            className="mt-1"
            value={hex}
            maxLength={7}
            onChange={(e) => setHex(e.target.value)}
          />
        </div>
        <input
          type="color"
          aria-label="Выбрать цвет на палитре"
          value={HEX.test(hex) ? hex : "#000000"}
          onChange={(e) => setHex(e.target.value.toUpperCase())}
          className="size-11 cursor-pointer rounded-sm border border-input bg-background p-1"
        />
        <Button
          disabled={disabled || !customValid}
          onClick={async () => {
            if (await onAdd({ name: name.trim(), hex: hex.toUpperCase() })) {
              setName("");
              setHex("#");
            }
          }}
        >
          Добавить
        </Button>
      </div>
    </section>
  );
}
