export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/** Формат CURRENT_TIMESTAMP SQLite: «YYYY-MM-DD HH:MM:SS» в UTC (created_at/updated_at товаров и заказов). */
export function dbTimestamp(date: Date): string {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Начало текущих суток по Москве (UTC+3, без перехода на летнее время) в формате БД. */
export function startOfMoscowDay(date: Date): string {
  const msk = new Date(date.getTime() + MSK_OFFSET_MS);
  const midnightUtc = Date.UTC(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate());
  return dbTimestamp(new Date(midnightUtc - MSK_OFFSET_MS));
}
