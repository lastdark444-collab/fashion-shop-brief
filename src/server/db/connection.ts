import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { migrateDatabase } from "@/server/db/migrations";
import { SCHEMA_SQL, SCHEMA_VERSION } from "@/server/db/schema";

export type Db = Database.Database;

/**
 * Новая БД сразу получает текущую схему; уже созданная сначала мигрирует
 * (индексы SCHEMA_SQL ссылаются на новые колонки), потом досоздаются недостающие таблицы.
 */
export function applySchema(db: Db): void {
  const isNew = !db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get();
  if (isNew) {
    db.exec(SCHEMA_SQL);
    db.pragma(`user_version = ${SCHEMA_VERSION}`);
    return;
  }
  migrateDatabase(db);
  db.exec(SCHEMA_SQL);
}

/**
 * Функции SQL, которых нет в SQLite: lower() понимает только латиницу,
 * а поиску в админке нужен регистронезависимый русский текст.
 */
export function registerSqlFunctions(db: Db): void {
  db.function("seam_lower", { deterministic: true }, (value: unknown) =>
    typeof value === "string" ? value.toLocaleLowerCase("ru") : value,
  );
}

/** Открывает БД, включает внешние ключи и применяет схему. `:memory:` — для тестов. */
export function openDatabase(filename: string): Db {
  if (filename !== ":memory:") {
    fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
  }
  const db = new Database(filename);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  registerSqlFunctions(db);
  applySchema(db);
  return db;
}
