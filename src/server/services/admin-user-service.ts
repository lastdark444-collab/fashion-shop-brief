import type { AdminUserDto, DashboardDto, UserDto } from "@/shared/dto";
import { toMoneyDto } from "@/shared/lib/money";
import { assertAdmin } from "@/server/auth/policy";
import type { Clock } from "@/server/lib/clock";
import { startOfMoscowDay } from "@/server/lib/clock";
import { toAdminUserDto, toLowStockDto } from "@/server/mappers/admin-mapper";
import { toAdminOrderListItemDto } from "@/server/mappers/order-mapper";
import type {
  AdminProductRepository,
  OrderRepository,
  UserRepository,
  VariantRepository,
} from "@/server/repositories/interfaces";

/** Пользователи в админке — только просмотр. */
export class AdminUserService {
  constructor(private readonly users: UserRepository) {}

  list(actor: UserDto | null): AdminUserDto[] {
    assertAdmin(actor);
    return this.users.listWithOrderCounts().map(toAdminUserDto);
  }
}

export const LOW_STOCK_THRESHOLD = 2;
const LOW_STOCK_LIMIT = 20;
const RECENT_ORDERS = 5;

/** Дашборд: счётчики, варианты с остатком 2 и меньше, пять последних заказов. */
export class AdminDashboardService {
  constructor(
    private readonly products: AdminProductRepository,
    private readonly orders: OrderRepository,
    private readonly users: UserRepository,
    private readonly variants: VariantRepository,
    private readonly clock: Clock,
  ) {}

  get(actor: UserDto | null): DashboardDto {
    assertAdmin(actor);
    const byStatus = this.products.countByStatus();
    return {
      products: {
        published: byStatus.published,
        drafts: byStatus.draft,
        total: byStatus.published + byStatus.draft + byStatus.archived,
      },
      orders: {
        today: this.orders.countSince(startOfMoscowDay(this.clock.now())),
        total: this.orders.count(),
      },
      revenue: toMoneyDto(this.orders.revenueKop()),
      users: this.users.count(),
      lowStock: this.variants.lowStock(LOW_STOCK_THRESHOLD, LOW_STOCK_LIMIT).map(toLowStockDto),
      recentOrders: this.orders
        .list({ limit: RECENT_ORDERS, offset: 0 })
        .rows.map(toAdminOrderListItemDto),
    };
  }
}
