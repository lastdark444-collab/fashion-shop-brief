import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Квадратная кнопка-иконка 44×44 для шапки. */
export const headerIconClass =
  "relative flex size-11 items-center justify-center transition-opacity hover:opacity-60";

/** Текстовый пункт шапки (меню, «Личный кабинет»): капс с разрядкой, подчёркивание при наведении. */
export const headerTextClass =
  "flex min-h-11 items-center text-sm tracking-caps uppercase underline-offset-4 hover:underline aria-[current=page]:underline";

export function HeaderIconButton({ className, ...props }: ComponentProps<"button">) {
  return <button type="button" className={cn(headerIconClass, className)} {...props} />;
}
