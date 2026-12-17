import type {
  AdminOrderDto,
  AdminOrderListItemDto,
  OrderStatus,
  PagedDto,
  UserDto,
} from "@/shared/dto";
import { ADMIN_PAGE_SIZE } from "@/shared/schemas/admin";
import type { AdminOrderQuery } from "@/shared/schemas/admin";
import { assertAdmin } from "@/server/auth/policy";
import type { TransactionRunner } from "@/server/db/transaction";
import type { OrderStatusPolicy } from "@/server/domain/order-status-policy";
import { NotFoundError } from "@/server/errors";
import type { Clock } from "@/server/lib/clock";
import { dbTimestamp } from "@/server/lib/clock";
import { toAdminOrderDto, toAdminOrderListItemDto } from "@/server/mappers/order-mapper";
import type {
  OrderRepository,
  UserRepository,
  VariantRepository,
} from "@/server/repositories/interfaces";

/** Заказы в админке: список с фильтром и поиском, карточка, смена статуса по правилам. */
export class AdminOrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly users: UserRepository,
    private readonly variants: VariantRepository,
    private readonly policy: OrderStatusPolicy,
    private readonly tx: TransactionRunner,
    private readonly clock: Clock,
  ) {}

  list(actor: UserDto | null, query: AdminOrderQuery): PagedDto<AdminOrderListItemDto> {
    assertAdmin(actor);
    const { rows, total } = this.orders.list({
      status: query.status,
      q: query.q,
      limit: ADMIN_PAGE_SIZE,
      offset: (query.page - 1) * ADMIN_PAGE_SIZE,
    });
    return {
      items: rows.map(toAdminOrderListItemDto),
      total,
      page: query.page,
      pageSize: ADMIN_PAGE_SIZE,
      pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    };
  }

  get(actor: UserDto | null, id: number): AdminOrderDto {
    assertAdmin(actor);
    const order = this.orders.findById(id);
    if (!order) throw new NotFoundError("Заказ не найден");
    const customer = this.users.findById(order.user_id);
    if (!customer) throw new NotFoundError("Покупатель заказа не найден");
    return toAdminOrderDto(
      order,
      customer,
      this.orders.findItems(id),
      this.policy.allowedFrom(order.status),
    );
  }

  /**
   * Смена статуса только по допустимым переходам (иначе 409).
   * Отмена в той же транзакции возвращает остатки на склад.
   */
  changeStatus(actor: UserDto | null, id: number, status: OrderStatus): AdminOrderDto {
    assertAdmin(actor);
    this.tx.run(() => {
      const order = this.orders.findById(id);
      if (!order) throw new NotFoundError("Заказ не найден");
      this.policy.assertTransition(order.status, status);
      if (this.policy.returnsStock(status)) {
        for (const item of this.orders.findItems(id)) {
          this.variants.incrementStock(item.variant_id, item.quantity);
        }
      }
      this.orders.updateStatus(id, status, dbTimestamp(this.clock.now()));
    });
    return this.get(actor, id);
  }
}
