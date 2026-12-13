import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import type { DB } from "./db.js";
import {
  HttpError,
  archiveItem,
  createBill,
  createItem,
  getBill,
  getSummary,
  listBills,
  listItems,
  updateItem,
} from "./service.js";

export function createApp(db: DB, clock: () => Date = () => new Date()) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/api/items", (_req, res) => res.json(listItems(db)));
  app.post("/api/items", (req, res) => res.status(201).json(createItem(db, req.body)));
  app.put("/api/items/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, "invalid id");
    res.json(updateItem(db, id, req.body));
  });
  app.delete("/api/items/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, "invalid id");
    archiveItem(db, id);
    res.status(204).send();
  });
  app.post("/api/bills", (req, res) => res.status(201).json(createBill(db, req.body, clock())));
  app.get("/api/bills", (_req, res) => res.json(listBills(db)));
  app.get("/api/bills/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new HttpError(400, "invalid id");
    res.json(getBill(db, id));
  });
  app.get("/api/summary", (_req, res) => res.json(getSummary(db, clock())));

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message, details: err.details });
    }
    if ((err as any)?.type === "entity.parse.failed") return res.status(400).json({ error: "invalid JSON" });
    console.error(err);
    res.status(500).json({ error: "internal error" });
  });

  return app;
}
