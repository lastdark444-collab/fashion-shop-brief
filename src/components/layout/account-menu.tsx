"use client";

import Link from "next/link";
import type { UserDto } from "@/shared/dto";
import { ADMIN_HREF } from "@/config/admin";
import { ACCOUNT_LABEL } from "@/config/navigation";
import { headerTextClass } from "@/components/layout/header-icon-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuthActions } from "@/hooks/use-auth-actions";
import { cn } from "@/lib/utils";

/** «Личный кабинет» в шапке у вошедшего: имя, email, «Админка» для администратора и «Выйти». */
export function AccountMenu({ user, className }: { user: UserDto; className?: string }) {
  const { logout } = useAuthActions();

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={`${ACCOUNT_LABEL}: ${user.name}`}
        className={cn(headerTextClass, className)}
      >
        {ACCOUNT_LABEL}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-60 rounded-sm border border-foreground p-0 shadow-none ring-0"
      >
        <DropdownMenuLabel className="px-4 py-3 font-normal">
          <span className="block text-sm">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="m-0" />
        {user.role === "admin" && (
          <DropdownMenuItem
            asChild
            className="min-h-11 cursor-pointer rounded-none px-4 text-xs tracking-caps uppercase"
          >
            <Link href={ADMIN_HREF}>Админка</Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() => void logout()}
          className="min-h-11 cursor-pointer rounded-none px-4 text-xs tracking-caps uppercase"
        >
          Выйти
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
