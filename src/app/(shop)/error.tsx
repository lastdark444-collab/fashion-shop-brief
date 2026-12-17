"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="container-page flex flex-col items-start gap-4 py-24 md:py-32" role="alert">
      <h1 className="text-2xl tracking-heading uppercase md:text-3xl">Что-то пошло не так</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Не получилось загрузить страницу. Попробуйте ещё раз.
      </p>
      <Button onClick={reset} className="mt-2">
        Повторить
      </Button>
    </div>
  );
}
