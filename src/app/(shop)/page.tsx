import { connection } from "next/server";
import { categoryTiles, homeSections, PRODUCT_ROW_SIZE } from "@/config/home";
import { ProductSection } from "@/components/common/product-section";
import { CategoryTiles } from "@/components/home/category-tiles";
import { Hero } from "@/components/home/hero";
import { getContainer } from "@/server/container";

/**
 * Главная (ТЗ 4.2). Секции с товарами скрываются целиком, если в них пусто;
 * плитки категорий показываются всегда, ячейка карточки рядом остаётся пустой.
 */
export default async function HomePage() {
  await connection();
  const { catalogService } = getContainer();
  const { newCollection, homeWear } = homeSections;
  const newProducts = catalogService.getNewCollection(PRODUCT_ROW_SIZE);
  const homeProducts = catalogService.getCategoryProducts(homeWear.category, PRODUCT_ROW_SIZE);

  return (
    <>
      <Hero />
      {/* Слой поверх липкого hero: при прокрутке наезжает на него, белый фон закрывает фото */}
      <div className="relative bg-background">
        {newProducts.length > 0 && (
          <ProductSection
            id="new-collection"
            title={newCollection.title}
            href={newCollection.href}
            products={newProducts}
          />
        )}
        <CategoryTiles
          women={{
            tile: categoryTiles.women,
            product: catalogService.getLatestInCategory(categoryTiles.women.category),
          }}
          men={{
            tile: categoryTiles.men,
            product: catalogService.getLatestInCategory(categoryTiles.men.category),
          }}
        />
        {homeProducts.length > 0 && (
          <ProductSection
            id="home-wear"
            title={homeWear.title}
            href={homeWear.href}
            products={homeProducts}
          />
        )}
      </div>
    </>
  );
}
