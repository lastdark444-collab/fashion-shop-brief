import type { Db } from "@/server/db/connection";

/** Абстракция транзакции: сервис не знает про SQLite, в тестах подменяется. */
export interface TransactionRunner {
  run<T>(work: () => T): T;
}

export class SqliteTransactionRunner implements TransactionRunner {
  constructor(private readonly db: Db) {}

  run<T>(work: () => T): T {
    return this.db.transaction(work)();
  }
}
