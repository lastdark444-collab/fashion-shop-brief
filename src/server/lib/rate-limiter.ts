import type { Clock } from "@/server/lib/clock";

export interface RateRule {
  /** Сколько попыток разрешено в окне. */
  limit: number;
  windowMs: number;
}

export type RateDecision = { allowed: true } | { allowed: false; retryAfterSec: number };

/** Чистить устаревшие ключи раз в столько вызовов, чтобы память не росла. */
const SWEEP_EVERY = 500;

/**
 * Ограничение частоты в памяти процесса (ТЗ 6.1 допускает простой счётчик в памяти):
 * скользящее окно — храним время попыток по ключу. После перезапуска сервера счётчики обнуляются,
 * между несколькими процессами не делятся — для макета на одном сервере этого достаточно.
 */
export class RateLimiter {
  private readonly hits = new Map<string, { times: number[]; windowMs: number }>();
  private calls = 0;

  constructor(private readonly clock: Clock) {}

  /** Учитывает попытку. Если лимит исчерпан, попытка не учитывается и возвращается время ожидания. */
  consume(key: string, rule: RateRule): RateDecision {
    const now = this.clock.now().getTime();
    if (++this.calls % SWEEP_EVERY === 0) this.sweep(now);

    const times = (this.hits.get(key)?.times ?? []).filter((t) => t > now - rule.windowMs);
    if (times.length >= rule.limit) {
      this.hits.set(key, { times, windowMs: rule.windowMs });
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((times[0] + rule.windowMs - now) / 1000)),
      };
    }
    times.push(now);
    this.hits.set(key, { times, windowMs: rule.windowMs });
    return { allowed: true };
  }

  private sweep(now: number): void {
    for (const [key, entry] of this.hits) {
      if (entry.times.every((t) => t <= now - entry.windowMs)) this.hits.delete(key);
    }
  }
}
