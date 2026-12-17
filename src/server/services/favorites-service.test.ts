import { beforeEach, describe, expect, it } from "vitest";
import { NotFoundError } from "@/server/errors";
import { createTestContainer, registerUser } from "@/server/testing/test-utils";

describe("FavoritesService", () => {
  let container: ReturnType<typeof createTestContainer>;
  let userId: number;

  beforeEach(async () => {
    container = createTestContainer();
    userId = (await registerUser(container)).id;
  });

  const productId = (slug: string) => container.catalogService.getProduct(slug).id;

  it("добавляет, не дублирует и удаляет", () => {
    const id = productId("trench-iz-hlopka");
    expect(container.favoritesService.add(userId, id)).toEqual([id]);
    expect(container.favoritesService.add(userId, id)).toEqual([id]);
    expect(container.favoritesService.remove(userId, id)).toEqual([]);
  });

  it("отдаёт карточки, последние добавленные первыми", () => {
    const first = productId("trench-iz-hlopka");
    const second = productId("botinki-chelsi");
    container.favoritesService.add(userId, first);
    container.favoritesService.add(userId, second);

    const cards = container.favoritesService.listProducts(userId);
    expect(cards.map((card) => card.id)).toEqual([second, first]);
    expect(cards[0].price.formatted).toContain("₽");
  });

  it("несуществующий товар — 404", () => {
    expect(() => container.favoritesService.add(userId, 999_999)).toThrow(NotFoundError);
  });

  it("у каждого пользователя своё избранное", async () => {
    const other = await registerUser(container, "boris@example.com");
    container.favoritesService.add(userId, productId("trench-iz-hlopka"));
    expect(container.favoritesService.listIds(other.id)).toEqual([]);
  });
});
