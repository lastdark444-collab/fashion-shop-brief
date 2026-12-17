import { formatDate } from "@/shared/lib/format";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { adminMetadata, getAdminOrNotFound } from "@/server/auth/guards";
import { getContainer } from "@/server/container";

export const generateMetadata = adminMetadata("Пользователи");

/** Пользователи — только просмотр (ТЗ 4.7). */
export default async function UsersPage() {
  const admin = await getAdminOrNotFound();
  const users = getContainer().adminUserService.list(admin);

  return (
    <>
      <PageHeader title="Пользователи" description={`Всего: ${users.length}`} />
      {users.length === 0 ? (
        <p className="text-sm text-muted-foreground">Пользователей пока нет</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Имя</TableHead>
              <TableHead>Почта</TableHead>
              <TableHead>Роль</TableHead>
              <TableHead>Почта подтверждена</TableHead>
              <TableHead>Регистрация</TableHead>
              <TableHead className="text-right">Заказов</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell>{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>
                  <Badge tone={user.role === "admin" ? "solid" : "outline"}>
                    {user.role === "admin" ? "Админ" : "Покупатель"}
                  </Badge>
                </TableCell>
                <TableCell>{user.verified ? "Да" : "Нет"}</TableCell>
                <TableCell className="whitespace-nowrap">{formatDate(user.createdAt)}</TableCell>
                <TableCell className="text-right">{user.orderCount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
