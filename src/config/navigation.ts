export interface NavLink {
  label: string;
  href: string;
}

export const CATALOG_HREF = "/catalog";
export const ABOUT_HREF = "/about";
export const ACCOUNT_LABEL = "Личный кабинет";

/** Главное меню в шапке и в мобильном меню. */
export const mainNav: NavLink[] = [
  { label: "Каталог", href: CATALOG_HREF },
  { label: "О бренде", href: ABOUT_HREF },
];
