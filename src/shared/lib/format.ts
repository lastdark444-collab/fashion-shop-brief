const NBSP = " ";

/** 499900 → «4 999 ₽», 12345 → «123,45 ₽». Разделитель разрядов — неразрывный пробел. */
export function formatPrice(amountKop: number): string {
  const sign = amountKop < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(amountKop));
  const rubles = Math.floor(abs / 100);
  const kopecks = abs % 100;
  const grouped = String(rubles).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  const fraction = kopecks === 0 ? "" : `,${String(kopecks).padStart(2, "0")}`;
  return `${sign}${grouped}${fraction}${NBSP}₽`;
}

/** Рубли из формы фильтра → копейки для БД. */
export function rublesToKop(rubles: number): number {
  return Math.round(rubles * 100);
}

/** pluralize(3, ["товар", "товара", "товаров"]) → «товара». */
export function pluralize(count: number, forms: readonly [string, string, string]): string {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return forms[2];
  if (n1 > 1 && n1 < 5) return forms[1];
  if (n1 === 1) return forms[0];
  return forms[2];
}

/** «24 товара», «1 товар». */
export function formatProductCount(count: number): string {
  return `${count} ${pluralize(count, ["товар", "товара", "товаров"])}`;
}

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Moscow",
});

/** Дата из SQLite («2026-10-06 11:00:00», UTC) или ISO → «6 октября 2026 г.». */
export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? parseDbDate(value) : value;
  return dateFormatter.format(date);
}

/** CURRENT_TIMESTAMP в SQLite хранится в UTC без зоны. */
export function parseDbDate(value: string): Date {
  const iso = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  return new Date(iso);
}
