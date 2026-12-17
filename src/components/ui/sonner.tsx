"use client";

import { Toaster as Sonner } from "sonner";
import type { ToasterProps } from "sonner";

/** Уведомления админки: чёрный текст на белом, рамка 1 px, без теней и скруглений. */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-right"
      toastOptions={{
        unstyled: false,
        classNames: {
          toast:
            "!rounded-sm !border !border-foreground !bg-background !text-foreground !shadow-none",
          error: "!border-destructive !text-destructive",
          description: "!text-muted-foreground",
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
