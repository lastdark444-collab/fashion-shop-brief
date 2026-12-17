"use client";

import { ArrowLeft, ArrowRight, Upload } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState } from "react";
import type { DragEvent } from "react";
import { toast } from "sonner";
import type { AdminColorDto, AdminImageDto, AdminProductDto } from "@/shared/dto";
import { PHOTO_HINT } from "@/config/admin";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, api, errorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

const ACCEPT = "image/jpeg,image/png,image/webp";
const ORDER_LABELS = ["На карточке", "При наведении"];

/**
 * Фото одного цвета: загрузка кнопкой или перетаскиванием файлов, порядок — перетаскиванием
 * миниатюр или стрелками (с клавиатуры), удаление, alt и свёрнутый «Источник фото».
 */
export function PhotoManager({
  productId,
  color,
  onChange,
}: {
  productId: number;
  color: AdminColorDto;
  onChange: (product: AdminProductDto) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const images = color.images;

  const upload = async (files: File[]) => {
    if (files.length === 0) return;
    setUploading(true);
    setUploadError(null);
    const form = new FormData();
    for (const file of files) form.append("files", file);
    try {
      const product = await api<AdminProductDto>(
        `/api/admin/products/${productId}/colors/${color.id}/images`,
        { method: "POST", formData: form },
      );
      onChange(product);
      toast.success(files.length === 1 ? "Фото загружено" : `Загружено фото: ${files.length}`);
    } catch (error) {
      const message =
        error instanceof ApiError && error.fields.files?.[0]
          ? error.fields.files[0]
          : errorMessage(error);
      setUploadError(message);
      toast.error(message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const reorder = async (from: number, to: number) => {
    if (from === to || to < 0 || to >= images.length) return;
    const ids = images.map((image) => image.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    try {
      onChange(
        await api<AdminProductDto>(`/api/admin/products/${productId}/images/reorder`, {
          method: "PATCH",
          body: { colorId: color.id, imageIds: ids },
        }),
      );
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const remove = async (image: AdminImageDto) => {
    try {
      onChange(await api<AdminProductDto>(`/api/admin/images/${image.id}`, { method: "DELETE" }));
      toast.success("Фото удалено");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const onDropFiles = (event: DragEvent) => {
    event.preventDefault();
    setDropActive(false);
    if (event.dataTransfer.files.length > 0) void upload([...event.dataTransfer.files]);
  };

  return (
    <div>
      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {images.map((image, index) => (
            <li
              key={image.id}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (dragIndex !== null) void reorder(dragIndex, index);
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={cn("border border-border p-2", dragIndex === index && "opacity-40")}
            >
              <div className="relative aspect-product cursor-grab bg-surface active:cursor-grabbing">
                <Image src={image.thumbUrl} alt="" fill sizes="200px" className="object-cover" />
                <span className="absolute top-1 left-1 bg-background px-1.5 text-caption tracking-caps uppercase">
                  {ORDER_LABELS[index] ?? `№ ${index + 1}`}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <div className="flex">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Фото ${index + 1}: левее`}
                    disabled={index === 0}
                    onClick={() => void reorder(index, index - 1)}
                  >
                    <ArrowLeft aria-hidden strokeWidth={1.5} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Фото ${index + 1}: правее`}
                    disabled={index === images.length - 1}
                    onClick={() => void reorder(index, index + 1)}
                  >
                    <ArrowRight aria-hidden strokeWidth={1.5} />
                  </Button>
                </div>
                <ConfirmButton
                  variant="link"
                  className="h-auto px-1 text-xs tracking-caps uppercase"
                  title="Удалить фото?"
                  description="Файл удалится с сервера, вернуть его нельзя."
                  confirmLabel="Удалить"
                  onConfirm={() => remove(image)}
                >
                  Удалить
                </ConfirmButton>
              </div>
              <ImageDetails image={image} onChange={onChange} />
            </li>
          ))}
        </ul>
      )}

      <div
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) {
            event.preventDefault();
            setDropActive(true);
          }
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={onDropFiles}
        className={cn(
          "mt-3 flex flex-col items-start gap-3 border border-dashed border-input p-4 sm:flex-row sm:items-center",
          dropActive && "border-foreground bg-muted",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => void upload([...(event.target.files ?? [])])}
        />
        <Button
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          aria-busy={uploading}
        >
          <Upload aria-hidden strokeWidth={1.5} />
          {uploading ? "Загружаем…" : "Загрузить фото"}
        </Button>
        <p className="text-xs text-muted-foreground">или перетащите файлы сюда. {PHOTO_HINT}</p>
      </div>
      {uploadError && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {uploadError}
        </p>
      )}
    </div>
  );
}

/** alt и источник фото; сохраняются кнопкой, когда что-то изменилось. */
function ImageDetails({
  image,
  onChange,
}: {
  image: AdminImageDto;
  onChange: (product: AdminProductDto) => void;
}) {
  const id = useId();
  const initial = {
    alt: image.alt,
    sourceUrl: image.sourceUrl ?? "",
    author: image.author ?? "",
    license: image.license ?? "",
  };
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const dirty = (Object.keys(initial) as Array<keyof typeof initial>).some(
    (key) => values[key] !== initial[key],
  );

  const save = async () => {
    setPending(true);
    setError(null);
    try {
      onChange(
        await api<AdminProductDto>(`/api/admin/images/${image.id}`, {
          method: "PATCH",
          body: values,
        }),
      );
      toast.success("Описание фото сохранено");
    } catch (err) {
      const fields = err instanceof ApiError ? err.fields : {};
      setError(Object.values(fields)[0]?.[0] ?? errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  const field = (key: keyof typeof values, label: string) => (
    <div>
      <label htmlFor={`${id}-${key}`} className="text-caption tracking-caps uppercase">
        {label}
      </label>
      <Input
        id={`${id}-${key}`}
        className="mt-1 h-9 md:text-xs"
        value={values[key]}
        onChange={(event) => setValues((prev) => ({ ...prev, [key]: event.target.value }))}
      />
    </div>
  );

  return (
    <div className="mt-2 grid gap-2">
      {field("alt", "Описание (alt)")}
      <details className="text-xs">
        <summary className="flex min-h-9 cursor-pointer items-center tracking-caps uppercase">
          Источник фото
        </summary>
        <div className="grid gap-2 pt-1">
          {field("sourceUrl", "Ссылка")}
          {field("author", "Автор")}
          {field("license", "Лицензия")}
        </div>
      </details>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {dirty && (
        <Button size="default" variant="outline" onClick={() => void save()} disabled={pending}>
          {pending ? "Сохраняем…" : "Сохранить"}
        </Button>
      )}
    </div>
  );
}
