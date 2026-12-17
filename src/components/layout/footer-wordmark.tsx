import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

/*
 * Геометрия в единицах viewBox. Текст растянут на всю ширину через textLength
 * (меняются только межбуквенные интервалы, сами буквы не искажаются).
 * Нижние ~9% букв обрезаны низом блока, как на референсе.
 */
const WIDTH = 1000;
const FONT_SIZE = 358;
const CAP_HEIGHT = FONT_SIZE * 0.727;
const VISIBLE_HEIGHT = Math.round(CAP_HEIGHT * 0.91);

/** Огромное название бренда в подвале. SVG масштабируется на любой ширине. */
export function FooterWordmark({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${VISIBLE_HEIGHT}`}
      preserveAspectRatio="xMidYMax meet"
      className={cn("block max-h-wordmark w-full fill-current", className)}
      aria-hidden
      focusable="false"
    >
      <text
        x="0"
        y={CAP_HEIGHT}
        textLength={WIDTH}
        lengthAdjust="spacing"
        fontSize={FONT_SIZE}
        className="font-sans font-medium"
      >
        {brand.name}
      </text>
    </svg>
  );
}
