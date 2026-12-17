"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef } from "react";
import type { ImageDto } from "@/shared/dto";
import { cn } from "@/lib/utils";

const SCROLL_SETTLE_MS = 80;
const MAIN_SIZES = "(min-width: 1024px) 50vw, 100vw";
const THUMB_SIZES = "72px";

/**
 * Галерея: лента со scroll-snap (свайп на телефоне), миниатюры и стрелки на десктопе.
 * Активный кадр контролирует родитель — например, переключает его при выборе цвета.
 */
export function ProductGallery({
  images,
  index,
  onIndexChange,
}: {
  images: ImageDto[];
  index: number;
  onIndexChange: (index: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Программная смена кадра (миниатюра, стрелка, выбор цвета) прокручивает ленту.
  useEffect(() => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    if (Math.round(track.scrollLeft / track.clientWidth) === index) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: index * track.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
  }, [index]);

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  // Свайп: когда лента остановилась, сообщаем родителю, какой кадр виден.
  const handleScroll = () => {
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      const track = trackRef.current;
      if (!track || track.clientWidth === 0) return;
      const visible = Math.round(track.scrollLeft / track.clientWidth);
      if (visible !== index) onIndexChange(visible);
    }, SCROLL_SETTLE_MS);
  };

  if (images.length === 0) {
    return (
      <div
        className="aspect-product w-full bg-surface"
        role="img"
        aria-label="Фото скоро появится"
      />
    );
  }

  const last = images.length - 1;

  return (
    <div className="lg:flex lg:gap-3">
      {images.length > 1 && (
        <ul aria-label="Миниатюры" className="hidden w-thumb shrink-0 flex-col gap-2 lg:flex">
          {images.map((image, i) => (
            <li key={image.id}>
              <button
                type="button"
                onClick={() => onIndexChange(i)}
                aria-label={`Фото ${i + 1} из ${images.length}`}
                aria-current={i === index}
                className={cn(
                  "relative block aspect-product w-full overflow-hidden border bg-surface transition-colors",
                  i === index ? "border-foreground" : "border-transparent hover:border-input",
                )}
              >
                <Image
                  src={image.thumbUrl}
                  alt=""
                  fill
                  sizes={THUMB_SIZES}
                  className="object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative min-w-0 flex-1">
        <div
          ref={trackRef}
          onScroll={handleScroll}
          aria-label="Фотографии товара"
          aria-roledescription="галерея"
          className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto"
        >
          {images.map((image, i) => (
            <div
              key={image.id}
              aria-roledescription="слайд"
              aria-label={`${i + 1} из ${images.length}`}
              aria-hidden={i !== index}
              className="relative aspect-product w-full shrink-0 snap-center bg-surface"
            >
              <Image
                src={image.url}
                alt={image.alt}
                fill
                sizes={MAIN_SIZES}
                preload={i === 0}
                className="object-cover"
              />
            </div>
          ))}
        </div>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => onIndexChange(Math.max(0, index - 1))}
              disabled={index === 0}
              aria-label="Предыдущее фото"
              className="absolute top-1/2 left-2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-sm bg-background/80 transition-opacity hover:bg-background disabled:opacity-0 lg:flex"
            >
              <ChevronLeft aria-hidden className="size-5" strokeWidth={1.25} />
            </button>
            <button
              type="button"
              onClick={() => onIndexChange(Math.min(last, index + 1))}
              disabled={index === last}
              aria-label="Следующее фото"
              className="absolute top-1/2 right-2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-sm bg-background/80 transition-opacity hover:bg-background disabled:opacity-0 lg:flex"
            >
              <ChevronRight aria-hidden className="size-5" strokeWidth={1.25} />
            </button>

            <div
              aria-hidden
              className="absolute inset-x-0 bottom-3 flex justify-center gap-1 lg:hidden"
            >
              {images.map((image, i) => (
                <span
                  key={image.id}
                  className={cn(
                    "h-0.5 w-6 transition-colors",
                    i === index ? "bg-foreground" : "bg-foreground/20",
                  )}
                />
              ))}
            </div>
            <p className="sr-only" aria-live="polite">
              Фото {index + 1} из {images.length}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
