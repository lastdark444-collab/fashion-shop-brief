import type { ReactNode } from "react";

/** Группа фильтров: подпись капсом и содержимое. fieldset/legend — для скринридеров. */
export function FilterGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-border py-5 first:border-t-0 first:pt-0">
      <legend className="float-left mb-3 w-full text-xs font-medium tracking-caps uppercase">
        {legend}
      </legend>
      <div className="clear-left">{children}</div>
    </fieldset>
  );
}
