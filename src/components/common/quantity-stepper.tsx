import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Степпер «− 1 +» в рамке. Кнопки 44×44, границы min/max отключают кнопки. */
export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  disabled = false,
  label,
  className,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  /** Что считаем — для подписей кнопок, например название товара */
  label: string;
  className?: string;
}) {
  const buttonClass =
    "flex size-11 items-center justify-center transition-colors hover:bg-muted disabled:pointer-events-none disabled:text-muted-foreground";

  return (
    <div
      role="group"
      aria-label={`Количество: ${label}`}
      className={cn("inline-flex items-center border border-input", className)}
    >
      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(value - 1)}
        disabled={disabled || value <= min}
        aria-label="Уменьшить количество"
      >
        <Minus aria-hidden className="size-3.5" strokeWidth={1.5} />
      </button>
      <output aria-live="polite" className="min-w-6 text-center text-sm tabular-nums">
        {value}
      </output>
      <button
        type="button"
        className={buttonClass}
        onClick={() => onChange(value + 1)}
        disabled={disabled || value >= max}
        aria-label="Увеличить количество"
      >
        <Plus aria-hidden className="size-3.5" strokeWidth={1.5} />
      </button>
    </div>
  );
}
