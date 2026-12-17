import type { ReadinessItemDto } from "@/shared/dto";
import { ConflictError } from "@/server/errors";

export interface ReadinessInput {
  name: string;
  description: string;
  priceKop: number;
  categoryId: number | null;
  /** id цветов товара. */
  colorIds: number[];
  /** Сколько фото у каждого цвета. */
  imageCountByColor: Map<number, number>;
  /** Сколько размеров в продаже (активных вариантов). */
  activeVariantCount: number;
}

/**
 * Готовность товара к публикации (ТЗ 4.7): название, описание, цена, категория,
 * минимум один цвет, у каждого цвета минимум одно фото, минимум один размер.
 * Невыполненное показывается чек-листом в форме.
 */
export class ProductReadiness {
  readonly items: ReadinessItemDto[];

  constructor(input: ReadinessInput) {
    const colorsWithoutPhotos = input.colorIds.filter(
      (id) => (input.imageCountByColor.get(id) ?? 0) === 0,
    ).length;

    this.items = [
      { key: "name", label: "Название", done: input.name.trim().length >= 2 },
      { key: "description", label: "Описание", done: input.description.trim().length > 0 },
      { key: "price", label: "Цена", done: input.priceKop > 0 },
      { key: "category", label: "Категория", done: input.categoryId !== null },
      { key: "colors", label: "Хотя бы один цвет", done: input.colorIds.length > 0 },
      {
        key: "photos",
        label:
          colorsWithoutPhotos > 0
            ? `Фото у каждого цвета (без фото: ${colorsWithoutPhotos})`
            : "Фото у каждого цвета",
        done: input.colorIds.length > 0 && colorsWithoutPhotos === 0,
      },
      { key: "sizes", label: "Хотя бы один размер в продаже", done: input.activeVariantCount > 0 },
    ];
  }

  get ready(): boolean {
    return this.items.every((item) => item.done);
  }

  get missing(): ReadinessItemDto[] {
    return this.items.filter((item) => !item.done);
  }

  /** Публикация невыполненного товара — 409 со списком того, чего не хватает. */
  assertReady(): void {
    if (this.ready) return;
    throw new ConflictError(
      `Нельзя опубликовать: не хватает — ${this.missing.map((item) => item.label.toLowerCase()).join(", ")}`,
    );
  }

  toDto(): { ready: boolean; items: ReadinessItemDto[] } {
    return { ready: this.ready, items: this.items };
  }
}
