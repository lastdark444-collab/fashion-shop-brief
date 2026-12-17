import type { OrderStatus, ProductStatus } from "@/shared/dto";
import { PRODUCT_STATUS_LABELS } from "@/config/admin";
import { ORDER_STATUS_LABELS } from "@/config/order-status";
import { Badge } from "@/components/ui/badge";

/** Тон серого вместо цвета (ТЗ 5.5): черновик светло-серый, опубликован чёрный, архив зачёркнут. */
const PRODUCT_TONES = { draft: "muted", published: "solid", archived: "struck" } as const;

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  return <Badge tone={PRODUCT_TONES[status]}>{PRODUCT_STATUS_LABELS[status]}</Badge>;
}

const ORDER_TONES = {
  paid: "outline",
  processing: "outline",
  shipped: "outline",
  completed: "solid",
  cancelled: "struck",
} as const;

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={ORDER_TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
}
