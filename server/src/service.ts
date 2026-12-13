import type { DB } from "./db.js";

export interface Item {
  id: number;
  name: string;
  priceCents: number;
  stock: number;
}

/** Thrown for any request the caller got wrong. Carries an HTTP status. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

interface ItemRow {
  id: number;
  name: string;
  price_cents: number;
  stock: number;
  archived?: number;
}
const toItem = (r: ItemRow): Item => ({
  id: r.id,
  name: r.name,
  priceCents: r.price_cents,
  stock: r.stock,
});

const isNonNegInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

export function parseItemInput(body: any): { name: string; priceCents: number; stock: number } {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name) throw new HttpError(400, "name is required");
  if (name.length > 100) throw new HttpError(400, "name is too long (max 100)");
  if (!isNonNegInt(body?.priceCents)) throw new HttpError(400, "priceCents must be a non-negative integer");
  if (!isNonNegInt(body?.stock)) throw new HttpError(400, "stock must be a non-negative integer");
  return { name, priceCents: body.priceCents, stock: body.stock };
}

export function listItems(db: DB): Item[] {
  return (db.prepare("SELECT * FROM items WHERE archived = 0 ORDER BY name COLLATE NOCASE, id").all() as ItemRow[]).map(toItem);
}

export function createItem(db: DB, input: unknown): Item {
  const v = parseItemInput(input);
  const info = db
    .prepare("INSERT INTO items (name, price_cents, stock) VALUES (?, ?, ?)")
    .run(v.name, v.priceCents, v.stock);
  return { id: Number(info.lastInsertRowid), ...v };
}

export function updateItem(db: DB, id: number, input: unknown): Item {
  const v = parseItemInput(input);
  const info = db
    .prepare("UPDATE items SET name = ?, price_cents = ?, stock = ? WHERE id = ? AND archived = 0")
    .run(v.name, v.priceCents, v.stock, id);
  if (info.changes === 0) throw new HttpError(404, `item ${id} not found`);
  return { id, ...v };
}

export function archiveItem(db: DB, id: number): void {
  const item = db.prepare("SELECT id, stock, archived FROM items WHERE id = ?").get(id) as
    | { id: number; stock: number; archived: number }
    | undefined;
  if (!item) throw new HttpError(404, `item ${id} not found`);
  if (item.archived === 1) throw new HttpError(404, `item ${id} not found`);
  if (item.stock !== 0) throw new HttpError(409, "only out-of-stock items can be removed");
  db.prepare("UPDATE items SET archived = 1 WHERE id = ?").run(id);
}

export interface BillLineInput {
  itemId: number;
  quantity: number;
}

export interface Bill {
  id: number;
  totalCents: number;
  createdAt: string;
  lines: { itemId: number; itemName: string; unitPriceCents: number; quantity: number }[];
}

/**
 * Creates a bill and reduces stock - all or nothing.
 *
 * Everything runs inside one SQLite transaction. If any line is short on
 * stock (or unknown) we throw, the transaction rolls back, and nothing
 * (no bill, no lines, no stock change) is written.
 */
export function createBill(db: DB, body: any, now: Date = new Date()): Bill {
  const rawLines = body?.lines;
  if (!Array.isArray(rawLines) || rawLines.length === 0) {
    throw new HttpError(400, "a bill needs at least one line");
  }

  // Validate and merge duplicate items so [A x2, A x3] is checked as A x5.
  const wanted = new Map<number, number>();
  for (const l of rawLines) {
    if (!Number.isInteger(l?.itemId) || !Number.isInteger(l?.quantity) || l.quantity <= 0) {
      throw new HttpError(400, "each line needs an integer itemId and a positive integer quantity");
    }
    wanted.set(l.itemId, (wanted.get(l.itemId) ?? 0) + l.quantity);
  }

  const getItem = db.prepare("SELECT * FROM items WHERE id = ?");
  // The "AND stock >= ?" guard makes the decrement itself safe, not just the earlier check.
  const decrement = db.prepare("UPDATE items SET stock = stock - ? WHERE id = ? AND stock >= ?");
  const insertBill = db.prepare("INSERT INTO bills (total_cents, created_at) VALUES (?, ?)");
  const insertLine = db.prepare(
    "INSERT INTO bill_lines (bill_id, item_id, item_name, unit_price_cents, quantity) VALUES (?, ?, ?, ?, ?)",
  );

  const run = db.transaction((): Bill => {
    const resolved: { item: ItemRow; quantity: number }[] = [];
    const shortages: { itemId: number; name: string; requested: number; available: number }[] = [];

    for (const [itemId, quantity] of wanted) {
      const item = getItem.get(itemId) as ItemRow | undefined;
      if (!item || item.archived === 1) throw new HttpError(404, `item ${itemId} not found`);
      if (item.stock < quantity) {
        shortages.push({ itemId, name: item.name, requested: quantity, available: item.stock });
      }
      resolved.push({ item, quantity });
    }
    if (shortages.length > 0) {
      throw new HttpError(409, "not enough stock", { shortages });
    }

    const total = resolved.reduce((sum, r) => sum + r.item.price_cents * r.quantity, 0);
    const createdAt = now.toISOString();
    const billId = Number(insertBill.run(total, createdAt).lastInsertRowid);

    for (const { item, quantity } of resolved) {
      if (decrement.run(quantity, item.id, quantity).changes !== 1) {
        throw new HttpError(409, "not enough stock", {
          shortages: [{ itemId: item.id, name: item.name, requested: quantity, available: item.stock }],
        });
      }
      insertLine.run(billId, item.id, item.name, item.price_cents, quantity);
    }

    return {
      id: billId,
      totalCents: total,
      createdAt,
      lines: resolved.map((r) => ({
        itemId: r.item.id,
        itemName: r.item.name,
        unitPriceCents: r.item.price_cents,
        quantity: r.quantity,
      })),
    };
  });

  return run();
}

export interface Summary {
  date: string;
  totalSalesCents: number;
  billCount: number;
  lowestStock: Item[];
}

export interface BillSummary {
  id: number;
  totalCents: number;
  createdAt: string;
  itemCount: number;
}

export interface BillDetailLine {
  itemName: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface BillDetail {
  id: number;
  totalCents: number;
  createdAt: string;
  lines: BillDetailLine[];
}

export function listBills(db: DB): BillSummary[] {
  return (db.prepare(`
    SELECT b.id, b.total_cents AS totalCents, b.created_at AS createdAt,
           COALESCE(SUM(bl.quantity), 0) AS itemCount
    FROM bills b
    LEFT JOIN bill_lines bl ON bl.bill_id = b.id
    GROUP BY b.id
    ORDER BY b.created_at DESC, b.id DESC
  `).all() as BillSummary[]).map((bill) => ({
    id: bill.id,
    totalCents: bill.totalCents,
    createdAt: bill.createdAt,
    itemCount: bill.itemCount,
  }));
}

export function getBill(db: DB, id: number): BillDetail {
  const bill = db.prepare(
    "SELECT id, total_cents AS totalCents, created_at AS createdAt FROM bills WHERE id = ?",
  ).get(id) as Omit<BillDetail, "lines"> | undefined;
  if (!bill) throw new HttpError(404, `bill ${id} not found`);
  const lines = (db.prepare(`
    SELECT item_name AS itemName, unit_price_cents AS unitPriceCents, quantity
    FROM bill_lines
    WHERE bill_id = ?
    ORDER BY id
  `).all(id) as Omit<BillDetailLine, "lineTotalCents">[]).map((line) => ({
    ...line,
    lineTotalCents: line.unitPriceCents * line.quantity,
  }));
  return { ...bill, lines };
}

/** "Today" = the server's local calendar day. */
export function getSummary(db: DB, now: Date = new Date()): Summary {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const row = db
    .prepare(
      "SELECT COALESCE(SUM(total_cents), 0) AS total, COUNT(*) AS n FROM bills WHERE created_at >= ? AND created_at < ?",
    )
    .get(start.toISOString(), end.toISOString()) as { total: number; n: number };
  const low = db.prepare("SELECT * FROM items WHERE archived = 0 ORDER BY stock ASC, name COLLATE NOCASE, id LIMIT 5").all() as ItemRow[];
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    totalSalesCents: row.total,
    billCount: row.n,
    lowestStock: low.map(toItem),
  };
}
