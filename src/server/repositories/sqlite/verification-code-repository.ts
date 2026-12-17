import type { Db } from "@/server/db/connection";
import type {
  NewVerificationCode,
  VerificationCodeRepository,
} from "@/server/repositories/interfaces";
import type { EmailVerificationCodeRow } from "@/server/repositories/rows";

export class SqliteVerificationCodeRepository implements VerificationCodeRepository {
  private readonly insert;
  private readonly latestActive;
  private readonly issuedSince;
  private readonly addAttempt;
  private readonly consumeOne;
  private readonly consumeActive;

  constructor(db: Db) {
    this.insert = db.prepare<[number, string, string, string], EmailVerificationCodeRow>(
      `INSERT INTO email_verification_codes (user_id, code_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?) RETURNING *`,
    );
    this.latestActive = db.prepare<[number], EmailVerificationCodeRow>(
      `SELECT * FROM email_verification_codes
       WHERE user_id = ? AND consumed_at IS NULL
       ORDER BY created_at DESC, id DESC LIMIT 1`,
    );
    this.issuedSince = db.prepare<[number, string], { created_at: string }>(
      `SELECT created_at FROM email_verification_codes
       WHERE user_id = ? AND created_at > ?
       ORDER BY created_at DESC, id DESC`,
    );
    this.addAttempt = db.prepare<[number], { attempts: number }>(
      "UPDATE email_verification_codes SET attempts = attempts + 1 WHERE id = ? RETURNING attempts",
    );
    this.consumeOne = db.prepare<[string, number]>(
      "UPDATE email_verification_codes SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL",
    );
    this.consumeActive = db.prepare<[string, number]>(
      "UPDATE email_verification_codes SET consumed_at = ? WHERE user_id = ? AND consumed_at IS NULL",
    );
  }

  create(code: NewVerificationCode): EmailVerificationCodeRow {
    const row = this.insert.get(code.userId, code.codeHash, code.expiresAt, code.createdAt);
    if (!row) throw new Error("INSERT INTO email_verification_codes не вернул строку");
    return row;
  }

  findLatestActive(userId: number): EmailVerificationCodeRow | undefined {
    return this.latestActive.get(userId);
  }

  listIssuedSince(userId: number, sinceIso: string): string[] {
    return this.issuedSince.all(userId, sinceIso).map((row) => row.created_at);
  }

  incrementAttempts(id: number): number {
    const row = this.addAttempt.get(id);
    if (!row) throw new Error(`Код ${id} не найден`);
    return row.attempts;
  }

  consume(id: number, atIso: string): void {
    this.consumeOne.run(atIso, id);
  }

  consumeAllActive(userId: number, atIso: string): void {
    this.consumeActive.run(atIso, userId);
  }
}
