# ShelfSmart

A tiny billing & stock app for one shop: manage items, create bills, see today's summary.

**Stack:** React + TypeScript (Vite) · Node + Express + TypeScript · SQLite (better-sqlite3) · Vitest + Supertest

## Run it (needs Node 20+)

```bash
git clone <this-repo-url> shelfsmart && cd shelfsmart
npm install
npm test        # 13 automated tests
npm run dev     # API on :3001, app on http://localhost:5173
```

The SQLite file (`shelfsmart.db`) is created in `server/` on first run.

## Features

- **Items**: add, edit, list (name, price, stock), and remove only out-of-stock items.
- **Out-of-stock UI**: archiveable items are highlighted red and cannot be selected for bills.
- **Bills**: searchable +/− bill builder with typed quantities, discard confirmation, and history
  details. Saving reduces stock.
  **If any item lacks stock, the whole bill is rejected and nothing changes.**
- **Today's summary**: total sales for today (server's local day) and the 5 lowest-stock items.
- **Dark responsive UI**: lime and orange accents, rounded cards, pill navigation, visible keyboard focus.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/items` | list |
| POST | `/api/items` | `{name, priceCents, stock}` |
| PUT | `/api/items/:id` | same body |
| DELETE | `/api/items/:id` | archive only if stock is 0; 409 otherwise |
| POST | `/api/bills` | `{lines:[{itemId, quantity}]}` -> 201, or 409 `not enough stock` with `details.shortages` |
| GET | `/api/bills` | newest-first `{id, totalCents, createdAt, itemCount}` summaries |
| GET | `/api/bills/:id` | full bill with `{itemName, unitPriceCents, quantity, lineTotalCents}` lines |
| GET | `/api/summary` | `{date, totalSalesCents, billCount, lowestStock}` |

## Design decisions

- **The stock rule is enforced in the database transaction** (`server/src/service.ts`, `createBill`).
  All lines are checked, then bill + lines + decrements are written in one transaction; any failure
  rolls everything back. The decrement is also guarded (`UPDATE ... WHERE stock >= ?`) and `CHECK (stock >= 0)`
  exists on the table, so stock can't go negative even if the code is changed carelessly later.
- **Duplicate lines are merged** before checking (`A x3` + `A x3` is checked as `A x6`).
- **Money is stored as integer paise** (`priceCents`) to avoid floating-point errors.
- **Bill lines snapshot the item name and price**, so later edits to an item don't change past bills.
- **Soft delete preserves history**: items are archived, never hard-deleted, so old bill lines remain readable.
- **Remove is restricted to zero stock**: the server rejects removal of stocked items.
- **Over-stock quantities are allowed in the UI on purpose**: the UI shows an inline warning,
  then the server remains authoritative and rejects the whole bill atomically if any line lacks stock.
- **"Today"** is the server's local calendar day; timestamps are stored in UTC.

## Tests (`server/test/shelfsmart.test.ts`)

Items CRUD + validation, successful bill, **not-enough-stock rolls back everything** (stock, bills and
lines all unchanged), duplicate lines, exact-stock edge, invalid/unknown inputs, and the daily summary
(ignores yesterday's bills, returns the 5 lowest-stock items). It also covers soft deletion,
archived-item restrictions, readable bill history, newest-first bill listing, and bill detail lines.

## UI notes

Use the top pill tabs for Dashboard, Items, and Bills. The bill builder supports search, item
selection, quantity +/− controls and typed quantities; it can be discarded, and pressing Esc exits
it. Out-of-stock items stay visible but cannot be selected.

## What I'd do with more time

Authentication, returns, pagination, and UI tests.
