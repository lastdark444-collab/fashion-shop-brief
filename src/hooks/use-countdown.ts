"use client";

import { useSyncExternalStore } from "react";

// Опрос чаще секунды, чтобы смена секунды не запаздывала; перерисовка — только когда секунда сменилась
function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 250);
  return () => clearInterval(timer);
}

const currentSecond = () => Math.floor(Date.now() / 1000);

/** Сколько целых секунд осталось до `targetMs` (Date.now() в мс), минимум 0. Обновляется раз в секунду. */
export function useCountdown(targetMs: number | null): number {
  const nowSec = useSyncExternalStore(subscribe, currentSecond, () => 0);
  return targetMs === null ? 0 : Math.max(0, Math.ceil(targetMs / 1000) - nowSec);
}

/** 42 → «0:42», 2350 → «39:10». */
export function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}
