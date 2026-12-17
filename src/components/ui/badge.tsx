import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/* Бейдж статуса: без ярких цветов — подпись и тон серого (ТЗ 5.5). */
const badgeVariants = cva(
  "inline-flex items-center rounded-sm border px-2 py-0.5 text-caption font-medium tracking-caps whitespace-nowrap uppercase",
  {
    variants: {
      tone: {
        solid: "border-foreground bg-foreground text-background",
        outline: "border-foreground text-foreground",
        muted: "border-border bg-muted text-muted-foreground",
        struck: "border-border text-muted-foreground line-through",
      },
    },
    defaultVariants: { tone: "outline" },
  },
);

function Badge({
  className,
  tone,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export { Badge, badgeVariants };
