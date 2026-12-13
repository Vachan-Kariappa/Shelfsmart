import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { openDb, type DB } from "../src/db.js";

let db: DB;
let now: Date;
let api: ReturnType<typeof request>;

const stockOf = (id: number) => (db.prepare("SELECT stock FROM items WHERE id=?").get(id) as { stock: number }).stock;
const count = (table: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

async function addItem(name: string, priceCents: number, stock: number): Promise<number> {
  const res = await api.post("/api/items").send({ name, priceCents, stock });
  expect(res.status).toBe(201);
  return res.body.id;
}

beforeEach(() => {
  db = openDb(":memory:");
  now = new Date(2026, 11, 12, 15, 0, 0); // 12 Dec 2026, local time
  api = request(createApp(db, () => now));
});

describe("items", () => {
  it("adds, edits and lists items", async () => {
    const id = await addItem("Milk", 5000, 10);
    const put = await api.put(`/api/items/${id}`).send({ name: "Milk 1L", priceCents: 5500, stock: 12 });
    expect(put.status).toBe(200);
    const list = await api.get("/api/items");
    expect(list.body).toEqual([{ id, name: "Milk 1L", priceCents: 5500, stock: 12 }]);
  });

  it("rejects invalid input", async () => {
    expect((await api.post("/api/items").send({ name: "", priceCents: 1, stock: 1 })).status).toBe(400);
    expect((await api.post("/api/items").send({ name: "X", priceCents: -1, stock: 1 })).status).toBe(400);
    expect((await api.post("/api/items").send({ name: "X", priceCents: 1, stock: 1.5 })).status).toBe(400);
    expect((await api.put("/api/items/999").send({ name: "X", priceCents: 1, stock: 1 })).status).toBe(404);
  });
});

describe("billing", () => {
  it("saves a bill, computes the total and reduces stock", async () => {
    const a = await addItem("Rice", 6000, 10);
    const b = await addItem("Soap", 3000, 5);
    const res = await api.post("/api/bills").send({
      lines: [
        { itemId: a, quantity: 2 },
        { itemId: b, quantity: 1 },
      ],
    });
    expect(res.status).toBe(201);
    expect(res.body.totalCents).toBe(15000);
    expect(stockOf(a)).toBe(8);
    expect(stockOf(b)).toBe(4);
  });

  it("rejects the WHOLE bill and changes nothing when any item lacks stock", async () => {
    const plenty = await addItem("Rice", 6000, 10);
    const scarce = await addItem("Soap", 3000, 1);

    const res = await api.post("/api/bills").send({
      lines: [
        { itemId: plenty, quantity: 3 }, // fine on its own
        { itemId: scarce, quantity: 2 }, // not enough
      ],
    });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe("not enough stock");
    expect(res.body.details.shortages).toEqual([{ itemId: scarce, name: "Soap", requested: 2, available: 1 }]);
    // Nothing changed: stock untouched, no bill or lines written.
    expect(stockOf(plenty)).toBe(10);
    expect(stockOf(scarce)).toBe(1);
    expect(count("bills")).toBe(0);
    expect(count("bill_lines")).toBe(0);
  });

  it("counts duplicate lines of the same item together", async () => {
    const id = await addItem("Pen", 1000, 4);
    const res = await api.post("/api/bills").send({
      lines: [
        { itemId: id, quantity: 3 },
        { itemId: id, quantity: 3 }, // 3 + 3 = 6 > 4
      ],
    });
    expect(res.status).toBe(409);
    expect(stockOf(id)).toBe(4);
  });

  it("allows buying exactly the remaining stock, then rejects the next sale", async () => {
    const id = await addItem("Gum", 500, 2);
    expect((await api.post("/api/bills").send({ lines: [{ itemId: id, quantity: 2 }] })).status).toBe(201);
    expect(stockOf(id)).toBe(0);
    expect((await api.post("/api/bills").send({ lines: [{ itemId: id, quantity: 1 }] })).status).toBe(409);
  });

  it("rejects empty bills, bad quantities and unknown items without side effects", async () => {
    const id = await addItem("Tea", 2000, 5);
    expect((await api.post("/api/bills").send({ lines: [] })).status).toBe(400);
    expect((await api.post("/api/bills").send({ lines: [{ itemId: id, quantity: 0 }] })).status).toBe(400);
    expect((await api.post("/api/bills").send({ lines: [{ itemId: id, quantity: -1 }] })).status).toBe(400);
    const unknown = await api.post("/api/bills").send({
      lines: [
        { itemId: id, quantity: 1 },
        { itemId: 9999, quantity: 1 },
      ],
    });
    expect(unknown.status).toBe(404);
    expect(stockOf(id)).toBe(5);
    expect(count("bills")).toBe(0);
  });
});

describe("today's summary", () => {
  it("totals only today's sales and lists the 5 lowest-stock items", async () => {
    const ids: number[] = [];
    for (const [i, stock] of [50, 3, 8, 1, 20, 5, 0].entries()) ids.push(await addItem(`Item${i}`, 1000, stock));

    // A bill from yesterday must not count towards today.
    now = new Date(2026, 11, 11, 12, 0, 0);
    await api.post("/api/bills").send({ lines: [{ itemId: ids[0], quantity: 1 }] }); // 1000
    now = new Date(2026, 11, 12, 9, 0, 0);
    await api.post("/api/bills").send({ lines: [{ itemId: ids[0], quantity: 2 }] }); // 2000
    now = new Date(2026, 11, 12, 18, 0, 0);
    await api.post("/api/bills").send({ lines: [{ itemId: ids[4], quantity: 1 }] }); // 1000

    const res = await api.get("/api/summary");
    expect(res.body.date).toBe("2026-12-12");
    expect(res.body.totalSalesCents).toBe(3000);
    expect(res.body.billCount).toBe(2);
    expect(res.body.lowestStock.map((i: any) => i.stock)).toEqual([0, 1, 3, 5, 8]);
  });
});

describe("soft deletion and bill history", () => {
  it("blocks deletion when stock is greater than zero", async () => {
    const id = await addItem("Book", 500, 2);
    const res = await api.delete(`/api/items/${id}`);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("only out-of-stock items can be removed");
  });

  it("allows deletion at zero stock and hides it from list and summary", async () => {
    const id = await addItem("Pad", 300, 0);
    expect((await api.delete(`/api/items/${id}`)).status).toBe(204);
    expect((await api.get("/api/items")).body).toEqual([]);

    const summary = await api.get("/api/summary");
    expect(summary.body.lowestStock).toEqual([]);
    expect((await api.post("/api/bills").send({ lines: [{ itemId: id, quantity: 1 }] })).status).toBe(404);
  });

  it("keeps old bill data readable after an item is archived", async () => {
    const id = await addItem("Pen", 1000, 1);
    const created = await api.post("/api/bills").send({ lines: [{ itemId: id, quantity: 1 }] });
    expect(created.status).toBe(201);
    expect((await api.delete(`/api/items/${id}`)).status).toBe(204);

    const detail = await api.get(`/api/bills/${created.body.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.lines).toEqual([
      { itemName: "Pen", unitPriceCents: 1000, quantity: 1, lineTotalCents: 1000 },
    ]);
  });

  it("lists bills newest first and returns bill detail lines", async () => {
    const id = await addItem("Tea", 2000, 10);
    now = new Date(2026, 11, 12, 9, 0, 0);
    const first = await api.post("/api/bills").send({ lines: [{ itemId: id, quantity: 2 }] });
    now = new Date(2026, 11, 12, 10, 0, 0);
    const second = await api.post("/api/bills").send({
      lines: [
        { itemId: id, quantity: 1 },
      ],
    });

    const list = await api.get("/api/bills");
    expect(list.status).toBe(200);
    expect(list.body.map((bill: any) => bill.id)).toEqual([second.body.id, first.body.id]);
    expect(list.body[0]).toEqual({
      id: second.body.id,
      totalCents: 2000,
      createdAt: now.toISOString(),
      itemCount: 1,
    });

    const detail = await api.get(`/api/bills/${first.body.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.lines).toEqual([
      { itemName: "Tea", unitPriceCents: 2000, quantity: 2, lineTotalCents: 4000 },
    ]);
  });

  it("returns 404 for missing and already archived items", async () => {
    expect((await api.delete("/api/items/999")).status).toBe(404);
    expect((await api.get("/api/bills/999")).status).toBe(404);
  });
});
