import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Плашка выбора поверх нативного checkbox/radio: клавиатура, фокус и disabled работают сами.
 * fill — выбранная плашка залита чёрным (размеры), outline — только рамка (цвета, чтобы свотч был виден).
 */
export function OptionChip({
  type,
  name,
  value,
  checked,
  disabled = false,
  onChange,
  selectedStyle = "fill",
  children,
  className,
}: {
  type: "checkbox" | "radio";
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  selectedStyle?: "fill" | "outline";
  children: ReactNode;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "relative inline-flex",
        disabled ? "cursor-not-allowed" : "cursor-pointer",
        className,
      )}
    >
      <input
        type={type}
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        className={cn(
          "flex min-h-11 w-full min-w-11 items-center justify-center gap-2 rounded-sm border border-input px-3 text-sm transition-colors",
          "peer-hover:border-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
          "peer-disabled:border-border peer-disabled:bg-muted peer-disabled:text-muted-foreground peer-disabled:line-through",
          selectedStyle === "fill"
            ? "peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background"
            : "peer-checked:border-foreground peer-checked:ring-1 peer-checked:ring-foreground peer-checked:ring-inset",
        )}
      >
        {children}
      </span>
    </label>
  );
}

/** Кружок цвета внутри плашки. */
export function Swatch({ hex, className }: { hex: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("size-3.5 shrink-0 rounded-full border border-foreground/15", className)}
      style={{ backgroundColor: hex }}
    />
  );
}
