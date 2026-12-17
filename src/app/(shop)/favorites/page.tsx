import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { FavoritesGuest } from "@/components/favorites/favorites-guest";
import { FavoritesList } from "@/components/favorites/favorites-list";
import { getContainer } from "@/server/container";
import { getCurrentUser } from "@/server/http/session";

const TITLE = "Избранное";

export const metadata: Metadata = { title: TITLE };

export default async function FavoritesPage() {
  const user = await getCurrentUser();

  return (
    <div className="container-page pt-4 pb-16 md:pt-8 md:pb-24">
      <Breadcrumbs items={[{ label: "Главная", href: "/" }, { label: TITLE }]} />
      <h1 className="mt-4 mb-2 text-lg tracking-heading uppercase md:mt-6 md:text-2xl">{TITLE}</h1>
      {user ? (
        <FavoritesList initialProducts={getContainer().favoritesService.listProducts(user.id)} />
      ) : (
        <FavoritesGuest />
      )}
    </div>
  );
}
