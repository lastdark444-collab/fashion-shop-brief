import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/** Хеш кода подтверждения: в БД лежит только он, сам код — только в письме. */
export interface CodeHasher {
  hash(userId: number, code: string): string;
  /** Сравнение в постоянное время: по времени ответа нельзя подобрать код. */
  matches(userId: number, code: string, expectedHash: string): boolean;
}

/** HMAC-SHA256 с секретом EMAIL_CODE_SECRET. id пользователя в сообщении: хеш не переносится на чужой аккаунт. */
export class HmacCodeHasher implements CodeHasher {
  constructor(private readonly secret: string) {}

  hash(userId: number, code: string): string {
    return createHmac("sha256", this.secret).update(`${userId}:${code}`).digest("hex");
  }

  matches(userId: number, code: string, expectedHash: string): boolean {
    const actual = Buffer.from(this.hash(userId, code), "hex");
    const expected = Buffer.from(expectedHash, "hex");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}

/** Случайный код из `length` цифр (crypto.randomInt, ведущие нули сохраняются). */
export function generateNumericCode(length: number): string {
  return String(randomInt(0, 10 ** length)).padStart(length, "0");
}
