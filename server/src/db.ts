import Database from "better-sqlite3";

export type DB = Database.Database;

/** Opens (and migrates) a SQLite database. Use ":memory:" for tests. */
export function openDb(file: string): DB {
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT    NOT NULL,
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      stock       INTEGER NOT NULL CHECK (stock >= 0),
      archived    INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS bills (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      total_cents INTEGER NOT NULL,
      created_at  TEXT    NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bill_lines (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      bill_id          INTEGER NOT NULL REFERENCES bills(id),
      item_id          INTEGER NOT NULL REFERENCES items(id),
      item_name        TEXT    NOT NULL,
      unit_price_cents INTEGER NOT NULL,
      quantity         INTEGER NOT NULL CHECK (quantity > 0)
    );
    CREATE INDEX IF NOT EXISTS idx_bills_created_at ON bills(created_at);
  `);
  const itemColumns = db.prepare("PRAGMA table_info(items)").all() as { name: string }[];
  if (!itemColumns.some((column) => column.name === "archived")) {
    db.exec("ALTER TABLE items ADD COLUMN archived INTEGER NOT NULL DEFAULT 0");
  }
  return db;
}
