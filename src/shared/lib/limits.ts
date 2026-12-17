/** Максимум штук одной позиции в корзине. Без зависимостей — импортируется и в клиентский код. */
export const MAX_ITEM_QUANTITY = 99;

/** Максимум разных позиций в корзине (гостевой и при синхронизации). */
export const MAX_CART_LINES = 100;

/** Правила кода подтверждения почты (ТЗ 4.6). Клиент берёт отсюда длину кода и интервал отправки. */
export const EMAIL_CODE = {
  length: 6,
  ttlMinutes: 10,
  maxAttempts: 5,
  resendIntervalSec: 60,
  maxPerHour: 5,
} as const;
