import type { NavLink } from "@/config/navigation";

export interface FooterColumn {
  title: string;
  links: NavLink[];
}

const stub = (label: string): NavLink => ({ label, href: "#" });

/** Тексты подвала (ТЗ, 4.2.1). Колонка «Коллекции» строится из категорий БД. */
export const footerContent = {
  menu: {
    title: "Меню",
    links: ["История", "Деятельность", "Магазины", "Цифры", "О нас в СМИ"].map(stub),
  },
  collectionsTitle: "Коллекции",
  contacts: {
    title: "Контакты",
    links: ["Телеграм", "Вконтакте", "Пинтерест", "Дзен"].map(stub),
  },
  help: {
    title: "Помощь",
    links: ["Оплата", "Доставка", "Обмен и возврат", "Подарочная карта", "Возврат товара"].map(
      stub,
    ),
  },
} satisfies Record<string, FooterColumn | string>;
