import { useState } from "react";
import { ApiError, api, rupees, type Item, type Shortage } from "./api";

interface Line {
  itemId: number;
  quantity: number;
}

export function BillPanel({ items, onSaved }: { items: Item[]; onSaved: () => Promise<void> }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [pick, setPick] = useState("");
  const [message, setMessage] = useState("");
  const [shortages, setShortages] = useState<Shortage[]>([]);
  const [error, setError] = useState("");

  const byId = new Map(items.map((i) => [i.id, i]));
  const total = lines.reduce((s, l) => s + (byId.get(l.itemId)?.priceCents ?? 0) * l.quantity, 0);

  function add() {
    const id = Number(pick);
    if (!id) return;
    setLines((ls) =>
      ls.some((l) => l.itemId === id) ? ls.map((l) => (l.itemId === id ? { ...l, quantity: l.quantity + 1 } : l)) : [...ls, { itemId: id, quantity: 1 }],
    );
    setMessage("");
  }

  async function save() {
    setError("");
    setShortages([]);
    setMessage("");
    try {
      const bill = await api.createBill(lines);
      setMessage(`Bill #${bill.id} saved — ${rupees(bill.totalCents)}`);
      setLines([]);
      await onSaved();
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message === "not enough stock" ? "Bill NOT saved: not enough stock. Nothing was changed." : e.message);
        setShortages(e.shortages);
        await onSaved(); // stock may have changed elsewhere; show fresh numbers
      } else setError("Could not reach the server");
    }
  }

  return (
    <section>
      <h2>New bill</h2>
      <div className="row">
        <select aria-label="Item" value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Choose an item…</option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>{i.name} ({i.stock} in stock)</option>
          ))}
        </select>
        <button onClick={add} disabled={!pick}>Add to bill</button>
      </div>
      {lines.length > 0 && (
        <table>
          <thead><tr><th>Item</th><th>Qty</th><th>Amount</th><th /></tr></thead>
          <tbody>
            {lines.map((l) => {
              const item = byId.get(l.itemId);
              return (
                <tr key={l.itemId}>
                  <td>{item?.name ?? `#${l.itemId}`}</td>
                  <td>
                    <input
                      type="number" min={1} step={1} aria-label={`Quantity for ${item?.name}`} className="qty"
                      value={l.quantity}
                      onChange={(e) => {
                        const q = Math.max(1, Math.floor(Number(e.target.value) || 1));
                        setLines((ls) => ls.map((x) => (x.itemId === l.itemId ? { ...x, quantity: q } : x)));
                      }}
                    />
                  </td>
                  <td>{rupees((item?.priceCents ?? 0) * l.quantity)}</td>
                  <td><button className="secondary" onClick={() => setLines((ls) => ls.filter((x) => x.itemId !== l.itemId))}>Remove</button></td>
                </tr>
              );
            })}
          </tbody>
          <tfoot><tr><td colSpan={2}><strong>Total</strong></td><td colSpan={2}><strong>{rupees(total)}</strong></td></tr></tfoot>
        </table>
      )}
      {lines.length > 0 && <button onClick={save}>Save bill</button>}
      {message && <p className="ok" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {shortages.length > 0 && (
        <ul className="error">
          {shortages.map((s) => (
            <li key={s.itemId}>{s.name}: wanted {s.requested}, only {s.available} in stock</li>
          ))}
        </ul>
      )}
    </section>
  );
}
