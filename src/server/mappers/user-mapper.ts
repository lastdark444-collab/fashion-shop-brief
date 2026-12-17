import type { UserDto } from "@/shared/dto";
import type { UserRow } from "@/server/repositories/rows";

/** password_hash и служебные даты намеренно не попадают в DTO. */
export function toUserDto(row: UserRow): UserDto {
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}
