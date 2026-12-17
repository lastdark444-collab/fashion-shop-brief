import type { ProductCardDto } from "@/shared/dto";
import { NotFoundError } from "@/server/errors";
import type { FavoriteRepository, ProductRepository } from "@/server/repositories/interfaces";
import type { CatalogService } from "@/server/services/catalog-service";

/** Избранное: добавить можно только опубликованный товар; снятые с публикации не показываются. */
export class FavoritesService {
  constructor(
    private readonly favorites: FavoriteRepository,
    private readonly products: ProductRepository,
    private readonly catalog: CatalogService,
  ) {}

  listIds(userId: number): number[] {
    return this.favorites.listProductIds(userId);
  }

  listProducts(userId: number): ProductCardDto[] {
    return this.catalog.getCardsByIds(this.favorites.listProductIds(userId));
  }

  add(userId: number, productId: number): number[] {
    if (this.products.findPublishedByIds([productId]).length === 0) {
      throw new NotFoundError("Товар не найден");
    }
    this.favorites.add(userId, productId);
    return this.listIds(userId);
  }

  remove(userId: number, productId: number): number[] {
    this.favorites.remove(userId, productId);
    return this.listIds(userId);
  }
}
