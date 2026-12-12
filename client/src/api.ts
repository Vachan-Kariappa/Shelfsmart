export interface Item {
  id: number;
  name: string;
  priceCents: number;
  stock: number;
}
export interface Summary {
  date: string;
  totalSalesCents: number;
  billCount: number;
  lowestStock: Item[];
}
export interface Shortage {
  itemId: number;
  name: string;
  requested: number;
  available: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public shortages: Shortage[] = [],
  ) {
    super(message);
  }
}

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, data.details?.shortages ?? []);
  return data as T;
}

export const api = {
  items: () => call<Item[]>("/items"),
  addItem: (i: Omit<Item, "id">) => call<Item>("/items", "POST", i),
  editItem: (id: number, i: Omit<Item, "id">) => call<Item>(`/items/${id}`, "PUT", i),
  createBill: (lines: { itemId: number; quantity: number }[]) => call<{ id: number; totalCents: number }>("/bills", "POST", { lines }),
  summary: () => call<Summary>("/summary"),
};

export const rupees = (cents: number) => `₹${(cents / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "12.50" -> 1250. Returns null if not a valid non-negative amount with at most 2 decimals. */
export function parsePriceToCents(text: string): number | null {
  const t = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(parseFloat(t) * 100);
}
