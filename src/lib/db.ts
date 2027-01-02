import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL } from "./schema";

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "cardapio.db");

declare global {
  var __cardapioDb: Database.Database | undefined;
}

function open(): Database.Database {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  console.log(`[banco] abrindo ${DB_PATH}`);
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.exec(SCHEMA_SQL);
  migrate(db);
  return db;
}

/** Colunas novas em tabelas que já existiam no banco de produção. */
function migrate(db: Database.Database) {
  const has = (table: string, col: string) =>
    (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === col);
  if (!has("store_billing", "cycle")) db.exec("ALTER TABLE store_billing ADD COLUMN cycle TEXT NOT NULL DEFAULT 'monthly'");
  if (!has("store_billing", "promo")) db.exec("ALTER TABLE store_billing ADD COLUMN promo INTEGER NOT NULL DEFAULT 0");
  if (!has("store_billing", "promo_left")) db.exec("ALTER TABLE store_billing ADD COLUMN promo_left INTEGER NOT NULL DEFAULT 0");
  if (!has("store_billing", "payment_link_id")) db.exec("ALTER TABLE store_billing ADD COLUMN payment_link_id TEXT");
  if (!has("store_billing", "payment_link_url")) db.exec("ALTER TABLE store_billing ADD COLUMN payment_link_url TEXT");
  if (!has("stores", "tables_enabled")) db.exec("ALTER TABLE stores ADD COLUMN tables_enabled INTEGER NOT NULL DEFAULT 0");
  if (!has("stores", "tables_count")) db.exec("ALTER TABLE stores ADD COLUMN tables_count INTEGER NOT NULL DEFAULT 10");
  if (!has("orders", "table_label")) db.exec("ALTER TABLE orders ADD COLUMN table_label TEXT NOT NULL DEFAULT ''");
  if (!has("store_billing", "payment_link_key")) db.exec("ALTER TABLE store_billing ADD COLUMN payment_link_key TEXT");
  db.exec(`CREATE TABLE IF NOT EXISTS waiters (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id   INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  pin_hash   TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS waiter_sessions (
  token_hash TEXT PRIMARY KEY,
  waiter_id  INTEGER NOT NULL REFERENCES waiters(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);`);
  db.exec(`CREATE TABLE IF NOT EXISTS mp_payments (
    payment_id TEXT PRIMARY KEY,
    store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    value_cents INTEGER NOT NULL,
    paid_date TEXT NOT NULL,
    covers_until TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`);
}

/** Conexão única (reaproveitada entre hot-reloads em desenvolvimento). */
export function db(): Database.Database {
  if (!globalThis.__cardapioDb) globalThis.__cardapioDb = open();
  return globalThis.__cardapioDb;
}
