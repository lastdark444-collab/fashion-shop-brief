"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import type { OrderStatus } from "@/shared/dto";
import { ORDER_ACTION_LABELS, ORDER_STATUS_LABELS } from "@/config/order-status";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api-client";

/** Кнопки допустимых переходов. Отмена — с подтверждением: остатки вернутся на склад. */
export function OrderStatusActions({
  orderId,
  transitions,
}: {
  orderId: number;
  transitions: OrderStatus[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState<OrderStatus | null>(null);

  if (transitions.length === 0) {
    return <p className="text-sm text-muted-foreground">Статус окончательный, менять нечего</p>;
  }

  const change = async (status: OrderStatus) => {
    setPending(status);
    try {
      await api(`/api/admin/orders/${orderId}/status`, { method: "PATCH", body: { status } });
      toast.success(`Статус: ${ORDER_STATUS_LABELS[status].toLowerCase()}`);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {transitions.map((status) =>
        status === "cancelled" ? (
          <ConfirmButton
            key={status}
            variant="outline"
            title="Отменить заказ?"
            description="Заказ получит статус «Отменён», остатки вернутся на склад. Отменить отмену нельзя."
            confirmLabel="Отменить заказ"
            onConfirm={() => change(status)}
            disabled={pending !== null}
          >
            {ORDER_ACTION_LABELS[status]}
          </ConfirmButton>
        ) : (
          <Button
            key={status}
            onClick={() => void change(status)}
            disabled={pending !== null}
            aria-busy={pending === status}
          >
            {pending === status ? "Сохраняем…" : ORDER_ACTION_LABELS[status]}
          </Button>
        ),
      )}
    </div>
  );
}
