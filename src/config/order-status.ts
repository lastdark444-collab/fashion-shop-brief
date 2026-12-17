/** Статусы заказа и допустимые переходы (ТЗ 4.7). Остальные переходы запрещены (409). */
export const ORDER_STATUSES = ["paid", "processing", "shipped", "completed", "cancelled"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  paid: "Оплачен",
  processing: "В сборке",
  shipped: "Отправлен",
  completed: "Выполнен",
  cancelled: "Отменён",
};

/**
 * paid → processing → shipped → completed
 * paid → cancelled, processing → cancelled
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  paid: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["completed"],
  completed: [],
  cancelled: [],
};

/** Подписи кнопок смены статуса на странице заказа. */
export const ORDER_ACTION_LABELS: Record<OrderStatus, string> = {
  paid: "Оплачен",
  processing: "Передать в сборку",
  shipped: "Отметить отправленным",
  completed: "Завершить",
  cancelled: "Отменить заказ",
};
