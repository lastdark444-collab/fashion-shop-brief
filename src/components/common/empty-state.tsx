import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Пустой список: заголовок, пояснение и действие (кнопка/ссылка). */
export function EmptyState({
  title,
  text,
  action,
  bordered = true,
}: {
  title: string;
  text: string;
  action?: ReactNode;
  /** Линия сверху — когда блок стоит под заголовком страницы */
  bordered?: boolean;
}) {
  return (
    <div
      className={cn("flex flex-col items-start gap-4 py-12", bordered && "border-t border-border")}
    >
      <p className="text-base">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}
