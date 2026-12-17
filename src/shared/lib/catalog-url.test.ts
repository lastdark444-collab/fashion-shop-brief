import { describe, expect, it } from "vitest";
import { parseCatalogParams } from "@/shared/schemas/catalog";
import {
  categoryPatch,
  catalogUrl,
  countActiveFilters,
  toCatalogState,
  toggleValue,
} from "@/shared/lib/catalog-url";

describe("catalogUrl", () => {
  it("без фильтров — просто /catalog", () => {
    expect(catalogUrl()).toBe("/catalog");
    expect(catalogUrl({ sort: "new", page: 1, size: [], color: [] })).toBe("/catalog");
  });

  it("кладёт фильтры в query, списки через запятую", () => {
    const url = catalogUrl({
      category: "women",
      size: ["S", "M"],
      color: ["Чёрный"],
      minPrice: 1000,
      sort: "price_asc",
      page: 2,
    });
    const params = new URL(url, "http://x").searchParams;
    expect(params.get("category")).toBe("women");
    expect(params.get("size")).toBe("S,M");
    expect(params.get("color")).toBe("Чёрный");
    expect(params.get("minPrice")).toBe("1000");
    expect(params.get("sort")).toBe("price_asc");
    expect(params.get("page")).toBe("2");
  });

  it("URL → состояние → URL даёт то же самое", () => {
    const url = catalogUrl({
      category: "shoes",
      size: ["38", "ONE SIZE"],
      maxPrice: 9000,
      sort: "price_desc",
      page: 1,
    });
    const raw = Object.fromEntries(new URL(url, "http://x").searchParams);
    expect(catalogUrl(toCatalogState(parseCatalogParams(raw)))).toBe(url);
  });
});

describe("parseCatalogParams", () => {
  it("отбрасывает только неверные параметры", () => {
    const query = parseCatalogParams({
      minPrice: "abc",
      sort: "random",
      size: "M",
      category: "men",
    });
    expect(query).toMatchObject({ size: ["M"], category: "men", sort: "new", page: 1 });
    expect(query.minPrice).toBeUndefined();
  });

  it("минимальная цена больше максимальной — минимальная отбрасывается", () => {
    const query = parseCatalogParams({ minPrice: "9000", maxPrice: "1000" });
    expect(query.minPrice).toBeUndefined();
    expect(query.maxPrice).toBe(1000);
  });
});

describe("помощники состояния", () => {
  it("toggleValue добавляет и убирает", () => {
    expect(toggleValue(["S"], "M")).toEqual(["S", "M"]);
    expect(toggleValue(["S", "M"], "S")).toEqual(["M"]);
  });

  it("categoryPatch сбрасывает размеры, цвета и цену", () => {
    expect(categoryPatch("shoes")).toEqual({
      category: "shoes",
      size: [],
      color: [],
      minPrice: undefined,
      maxPrice: undefined,
    });
  });

  it("countActiveFilters считает фильтры, но не сортировку", () => {
    const state = toCatalogState(
      parseCatalogParams({
        category: "women",
        size: "S,M",
        minPrice: "1000",
        maxPrice: "5000",
        sort: "price_asc",
      }),
    );
    expect(countActiveFilters(state)).toBe(4);
  });
});
