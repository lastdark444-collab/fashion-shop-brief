import type { UserRole } from "@/shared/dto";
import type { Db } from "@/server/db/connection";
import type { NewUser, UserRepository } from "@/server/repositories/interfaces";
import type { UserListRow, UserRow } from "@/server/repositories/rows";

export class SqliteUserRepository implements UserRepository {
  private readonly byId;
  private readonly byEmail;
  private readonly insert;
  private readonly insertVerified;
  private readonly updatePending;
  private readonly verify;
  private readonly roleStmt;
  private readonly listStmt;
  private readonly countStmt;

  constructor(db: Db) {
    this.insertVerified = db.prepare<[string, string, string, string, string], UserRow>(`
      INSERT INTO users (email, password_hash, name, role, email_verified_at)
      VALUES (?, ?, ?, ?, ?) RETURNING *
    `);
    this.roleStmt = db.prepare<[string, number]>("UPDATE users SET role = ? WHERE id = ?");
    this.listStmt = db.prepare<[], UserListRow>(`
      SELECT u.*, (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count
      FROM users u ORDER BY u.created_at DESC, u.id DESC
    `);
    this.countStmt = db.prepare<[], { n: number }>("SELECT COUNT(*) AS n FROM users");
    this.byId = db.prepare<[number], UserRow>("SELECT * FROM users WHERE id = ?");
    this.byEmail = db.prepare<[string], UserRow>("SELECT * FROM users WHERE email = ?");
    this.insert = db.prepare<[string, string, string], UserRow>(
      "INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?) RETURNING *",
    );
    this.updatePending = db.prepare<[string, string, number], UserRow>(
      `UPDATE users SET name = ?, password_hash = ?
       WHERE id = ? AND email_verified_at IS NULL RETURNING *`,
    );
    this.verify = db.prepare<[string, number]>(
      "UPDATE users SET email_verified_at = ? WHERE id = ? AND email_verified_at IS NULL",
    );
  }

  findById(id: number): UserRow | undefined {
    return this.byId.get(id);
  }

  findByEmail(email: string): UserRow | undefined {
    return this.byEmail.get(email);
  }

  create(user: NewUser): UserRow {
    const row = this.insert.get(user.email, user.passwordHash, user.name);
    if (!row) throw new Error("INSERT INTO users не вернул строку");
    return row;
  }

  updateUnverified(id: number, data: { name: string; passwordHash: string }): UserRow {
    const row = this.updatePending.get(data.name, data.passwordHash, id);
    if (!row) throw new Error(`Пользователь ${id} не найден или уже подтвердил почту`);
    return row;
  }

  markEmailVerified(id: number, atIso: string): void {
    this.verify.run(atIso, id);
  }

  createVerified(user: NewUser & { role: UserRole; verifiedAt: string }): UserRow {
    const row = this.insertVerified.get(
      user.email,
      user.passwordHash,
      user.name,
      user.role,
      user.verifiedAt,
    );
    if (!row) throw new Error("INSERT INTO users не вернул строку");
    return row;
  }

  setRole(id: number, role: UserRole): void {
    this.roleStmt.run(role, id);
  }

  listWithOrderCounts(): UserListRow[] {
    return this.listStmt.all();
  }

  count(): number {
    return this.countStmt.get()?.n ?? 0;
  }
}
