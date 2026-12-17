export const ADMIN_HREF = "/admin";

/** Навигация админки (ТЗ 4.7). */
export const adminNav = [
  { label: "Дашборд", href: "/admin" },
  { label: "Товары", href: "/admin/products" },
  { label: "Категории", href: "/admin/categories" },
  { label: "Заказы", href: "/admin/orders" },
  { label: "Пользователи", href: "/admin/users" },
] as const;

export const PRODUCT_STATUS_LABELS = {
  draft: "Черновик",
  published: "Опубликован",
  archived: "Архив",
} as const;

/** Подсказка к загрузке фото (ТЗ 4.7). */
export const PHOTO_HINT =
  "Рекомендуется 4:5, от 1600×2000. JPG, PNG или WebP до 10 МБ, до 8 фото на цвет";
