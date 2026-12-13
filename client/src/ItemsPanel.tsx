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

  async function remove(i: Item) {
    if (!window.confirm(`Remove "${i.name}"?`)) return;
    try {
      await api.removeItem(i.id);
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Remove failed");
    }
  }

  return (
    <section className="card">
      <h2>Items</h2>
      <form onSubmit={submit} className="item-form">
        <label>Name<input aria-label="Item name" placeholder="Name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
        <label>Price<input aria-label="Item price" placeholder="Price ₹" inputMode="decimal" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} /></label>
        <label>Stock<input aria-label="Item stock" placeholder="Stock" inputMode="numeric" value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} /></label>
        <button type="submit">{editingId === null ? "Add item" : "Save changes"}</button>
        {editingId !== null && <button type="button" className="secondary" onClick={reset}>Cancel</button>}
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <table>
        <thead><tr><th>Name</th><th>Price</th><th>Stock</th><th /></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id} className={i.stock === 0 ? "out-of-stock-row" : ""}>
              <td>{i.name}</td>
              <td>{rupees(i.priceCents)}</td>
              <td>{i.stock}</td>
              <td>
                <div className="action-row">
                  {i.stock === 0 && <span className="badge out-badge">Out of stock</span>}
                  <button className="secondary" aria-label={`Edit ${i.name}`} onClick={() => startEdit(i)}>Edit</button>
                  {i.stock === 0 && <button className="danger" aria-label={`Remove ${i.name}`} onClick={() => remove(i)}>Remove</button>}
                </div>
              </td>
            </tr>
          ))}
          {items.length === 0 && <tr><td colSpan={4} className="muted">No items yet. Add your first one above.</td></tr>}
        </tbody>
      </table>
    </section>
  );
}
