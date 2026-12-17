import type { Db } from "@/server/db/connection";
import type { SessionRepository } from "@/server/repositories/interfaces";
import type { SessionRow } from "@/server/repositories/rows";

export class SqliteSessionRepository implements SessionRepository {
  private readonly insert;
  private readonly active;
  private readonly deleteById;
  private readonly deleteBefore;

  constructor(db: Db) {
    this.insert = db.prepare<[string, number, string]>(
      "INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)",
    );
    this.active = db.prepare<[string, string], SessionRow>(
      "SELECT * FROM sessions WHERE id = ? AND expires_at > ?",
    );
    this.deleteById = db.prepare<[string]>("DELETE FROM sessions WHERE id = ?");
    this.deleteBefore = db.prepare<[string]>("DELETE FROM sessions WHERE expires_at <= ?");
  }

  create(session: SessionRow): void {
    this.insert.run(session.id, session.user_id, session.expires_at);
  }

  findActive(id: string, nowIso: string): SessionRow | undefined {
    return this.active.get(id, nowIso);
  }

  delete(id: string): void {
    this.deleteById.run(id);
  }

  deleteExpired(nowIso: string): void {
    this.deleteBefore.run(nowIso);
  }
}
