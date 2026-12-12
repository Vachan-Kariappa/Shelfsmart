import { useState } from "react";
import { api, parsePriceToCents, rupees, type Item } from "./api";

interface Draft {
  name: string;
  price: string;
  stock: string;
}
const empty: Draft = { name: "", price: "", stock: "" };

export function ItemsPanel({ items, onChanged }: { items: Item[]; onChanged: () => Promise<void> }) {
  const [draft, setDraft] = useState<Draft>(empty);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  function startEdit(i: Item) {
    setEditingId(i.id);
    setDraft({ name: i.name, price: (i.priceCents / 100).toFixed(2), stock: String(i.stock) });
    setError("");
  }
  function reset() {
    setEditingId(null);
    setDraft(empty);
    setError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const priceCents = parsePriceToCents(draft.price);
    const stock = Number(draft.stock);
    if (!draft.name.trim()) return setError("Name is required");
    if (priceCents === null) return setError("Price must be a number like 49 or 49.50");
    if (!Number.isInteger(stock) || stock < 0 || draft.stock.trim() === "") return setError("Stock must be a whole number, 0 or more");
    try {
      const body = { name: draft.name.trim(), priceCents, stock };
      if (editingId === null) await api.addItem(body);
      else await api.editItem(editingId, body);
      reset();
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    }
  }

  return (
    <section>
      <h2>Items</h2>
      <form onSubmit={submit} className="row">
        <input aria-label="Name" placeholder="Name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        <input aria-label="Price" placeholder="Price ₹" inputMode="decimal" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
        <input aria-label="Stock" placeholder="Stock" inputMode="numeric" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} />
        <button type="submit">{editingId === null ? "Add item" : "Save changes"}</button>
        {editingId !== null && <button type="button" className="secondary" onClick={reset}>Cancel</button>}
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <table>
        <thead><tr><th>Name</th><th>Price</th><th>Stock</th><th /></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td>{i.name}</td>
              <td>{rupees(i.priceCents)}</td>
              <td>{i.stock}</td>
              <td><button className="secondary" onClick={() => startEdit(i)}>Edit</button></td>
            </tr>
          ))}
          {items.length === 0 && <tr><td colSpan={4} className="muted">No items yet. Add your first one above.</td></tr>}
        </tbody>
      </table>
    </section>
  );
}
