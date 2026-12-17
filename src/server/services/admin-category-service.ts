import type { AdminCategoryDto, UserDto } from "@/shared/dto";
import type { CategoryInput, CategoryUpdateInput } from "@/shared/schemas/admin";
import { assertAdmin } from "@/server/auth/policy";
import { ConflictError, NotFoundError } from "@/server/errors";
import { toAdminCategoryDto } from "@/server/mappers/admin-mapper";
import type { CategoryRepository } from "@/server/repositories/interfaces";
import type { CategoryRow } from "@/server/repositories/rows";

const field = (name: string, message: string) => new ConflictError(message, { [name]: [message] });

/**
 * Категории (ТЗ 4.7). Удалить можно только пустую категорию. Системные (women, men, home)
 * нельзя удалить и нельзя менять их slug — на них ссылаются главная и плитки; переименовать можно.
 */
export class AdminCategoryService {
  constructor(private readonly categories: CategoryRepository) {}

  list(actor: UserDto | null): AdminCategoryDto[] {
    assertAdmin(actor);
    return this.categories.listWithProductCounts().map(toAdminCategoryDto);
  }

  create(actor: UserDto | null, input: CategoryInput): AdminCategoryDto {
    assertAdmin(actor);
    if (this.categories.findBySlug(input.slug)) throw field("slug", "Такой адрес уже занят");
    const row = this.categories.create(input);
    return this.toDto(row.id);
  }

  update(actor: UserDto | null, id: number, input: CategoryUpdateInput): AdminCategoryDto {
    assertAdmin(actor);
    const category = this.require(id);

    if (input.slug !== undefined && input.slug !== category.slug) {
      if (category.is_system) {
        throw field("slug", "У системной категории адрес не меняется");
      }
      if (this.categories.findBySlug(input.slug)) throw field("slug", "Такой адрес уже занят");
    }
    if (
      input.sizeSet !== undefined &&
      input.sizeSet !== category.size_set &&
      this.categories.countProducts(id) > 0
    ) {
      throw field("sizeSet", "Набор размеров нельзя сменить, пока в категории есть товары");
    }

    this.categories.update(id, input);
    return this.toDto(id);
  }

  delete(actor: UserDto | null, id: number): void {
    assertAdmin(actor);
    const category = this.require(id);
    if (category.is_system) throw new ConflictError("Системную категорию удалить нельзя");
    const count = this.categories.countProducts(id);
    if (count > 0) {
      throw new ConflictError(`В категории есть товары (${count}): удалить можно только пустую`);
    }
    this.categories.delete(id);
  }

  private toDto(id: number): AdminCategoryDto {
    const row = this.categories.listWithProductCounts().find((category) => category.id === id);
    if (!row) throw new NotFoundError("Категория не найдена");
    return toAdminCategoryDto(row);
  }

  private require(id: number): CategoryRow {
    const category = this.categories.findById(id);
    if (!category) throw new NotFoundError("Категория не найдена");
    return category;
  }
}
