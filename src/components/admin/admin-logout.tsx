"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";

/** «Выйти» из админки: сессия удаляется, возвращаемся на главную. */
export function AdminLogout() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        try {
          await api("/api/auth/logout", { method: "POST" });
        } finally {
          router.replace("/");
          router.refresh();
        }
      }}
      className="flex min-h-11 items-center text-xs tracking-caps uppercase underline-offset-4 hover:underline disabled:opacity-50"
    >
      Выйти
    </button>
  );
}
