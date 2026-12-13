import { useEffect, useState } from "react";
import { ApiError, api, rupees, type BillDetail, type BillSummary, type Item, type Shortage } from "./api";

interface Line {
  itemId: number;
  quantity: number;
}

export function BillPanel({
  items,
  onSaved,
  initiallyOpen = false,
  onBuilderOpened,
}: {
  items: Item[];
  onSaved: () => Promise<void>;
  initiallyOpen?: boolean;
  onBuilderOpened?: () => void;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [builder, setBuilder] = useState(initiallyOpen);
  const [query, setQuery] = useState("");
  const [bills, setBills] = useState<BillSummary[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [detail, setDetail] = useState<BillDetail | null>(null);
  const [message, setMessage] = useState("");
  const [shortages, setShortages] = useState<Shortage[]>([]);
  const [error, setError] = useState("");

  async function loadBills() {
    try {
      setBills(await api.bills());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load bills");
    }
  }

  useEffect(() => {
    void loadBills();
  }, []);

  useEffect(() => {
    if (initiallyOpen) {
      setBuilder(true);
      onBuilderOpened?.();
    }
  }, [initiallyOpen, onBuilderOpened]);

  useEffect(() => {
    if (!builder) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setLines([]);
        setQuery("");
        setBuilder(false);
        setShortages([]);
        setError("");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [builder]);

  const byId = new Map(items.map((i) => [i.id, i]));
  const total = lines.reduce((s, l) => s + (byId.get(l.itemId)?.priceCents ?? 0) * l.quantity, 0);

  function toggleItem(item: Item) {
    if (item.stock === 0) return;
    setLines((ls) => ls.some((l) => l.itemId === item.id)
      ? ls.filter((l) => l.itemId !== item.id)
      : [...ls, { itemId: item.id, quantity: 1 }]);
  }

  function setQuantity(item: Item, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 1) return;
    setLines((ls) => ls.map((l) => l.itemId === item.id
      ? { ...l, quantity }
      : l));
  }

  function discard() {
    if (lines.length > 0 && !window.confirm("Discard this bill?")) return;
    setLines([]);
    setQuery("");
    setBuilder(false);
    setShortages([]);
    setError("");
  }

  async function save() {
    setError("");
    setShortages([]);
    setMessage("");
    try {
      const bill = await api.createBill(lines);
      setMessage(`Bill #${bill.id} saved — ${rupees(bill.totalCents)}`);
      setLines([]);
      setQuery("");
      setBuilder(false);
      await onSaved();
      await loadBills();
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.status === 409 && e.message === "not enough stock") {
          setError("Bill not saved: not enough stock. Nothing was changed.");
        } else if (e.status === 400) {
          setError("Bill not saved: please enter valid quantities and try again.");
        } else if (e.status === 404) {
          setError("Bill not saved: one or more selected items could not be found.");
        } else {
          setError("Could not save the bill. Please try again.");
        }
        setShortages(e.shortages);
        await onSaved(); // stock may have changed elsewhere; show fresh numbers
      } else setError("Could not reach the server");
    }
  }

  async function toggleDetail(id: number) {
    if (expanded === id) {
      setExpanded(null);
      setDetail(null);
      return;
    }
    try {
      setDetail(await api.bill(id));
      setExpanded(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load bill");
    }
  }

  const orderedItems = [...items].sort((a, b) => {
    const q = query.trim().toLowerCase();
    const am = q && a.name.toLowerCase().includes(q) ? 0 : 1;
    const bm = q && b.name.toLowerCase().includes(q) ? 0 : 1;
    return am - bm || a.name.localeCompare(b.name);
  });

  return (
    <section className="card bills-card">
      <div className="section-heading">
        <h2>Bills</h2>
        {!builder && <button onClick={() => { setBuilder(true); setMessage(""); setError(""); }}>Create bill</button>}
      </div>
      {builder ? (
        <div className="bill-builder">
          <label className="search-label">Search items
            <input aria-label="Search items" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search…" />
          </label>
          <div className="builder-list">
            {orderedItems.map((item) => {
              const line = lines.find((l) => l.itemId === item.id);
              const shortage = shortages.find((s) => s.itemId === item.id);
              const overStock = Boolean(line && line.quantity > item.stock);
              return (
                <article className={`builder-row ${item.stock === 0 ? "disabled-row" : ""} ${overStock || shortage ? "overstock-row" : ""}`} key={item.id}>
                  <label className="select-label">
                    <input
                      type="checkbox"
                      aria-label={`Select ${item.name}`}
                      checked={Boolean(line)}
                      disabled={item.stock === 0}
                      onChange={() => toggleItem(item)}
                    />
                    <span><strong>{item.name}</strong><small>{rupees(item.priceCents)} · Stock {item.stock}</small></span>
                  </label>
                  {item.stock === 0 && <span className="badge out-badge">Out of stock</span>}
                  {line && (
                    <div className="quantity-row">
                      <button aria-label={`Decrease quantity for ${item.name}`} onClick={() => setQuantity(item, line.quantity - 1)}>−</button>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        aria-label={`Quantity for ${item.name}`}
                        value={line.quantity}
                        onChange={(e) => {
                          const value = Number(e.target.value);
                          if (e.target.value !== "" && Number.isInteger(value)) setQuantity(item, value);
                        }}
                      />
                      <button aria-label={`Increase quantity for ${item.name}`} onClick={() => setQuantity(item, line.quantity + 1)}>+</button>
                      <strong>{rupees(item.priceCents * line.quantity)}</strong>
                    </div>
                  )}
                  {line && overStock && (
                    <p className="stock-hint" role="status">Only {item.stock} in stock</p>
                  )}
                </article>
              );
            })}
          </div>
          <div className="builder-footer">
            <strong>Running total: {rupees(total)}</strong>
            <div className="action-row">
              <button className="secondary" onClick={discard}>Discard bill</button>
              <button onClick={save} disabled={lines.length === 0}>Save bill</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bill-history">
          {bills.length === 0 ? (
            <p className="muted">No bills yet.</p>
          ) : bills.map((bill) => (
            <article className="bill-row" key={bill.id}>
              <button className="bill-summary" aria-expanded={expanded === bill.id} onClick={() => toggleDetail(bill.id)}>
                <span><strong>Bill #{bill.id}</strong><small>{new Date(bill.createdAt).toLocaleString()}</small></span>
                <span>{bill.itemCount} item(s)</span>
                <strong>{rupees(bill.totalCents)}</strong>
              </button>
              {expanded === bill.id && detail && (
                <div className="bill-detail">
                  {detail.lines.map((line, index) => (
                    <div className="detail-line" key={index}>
                      <span>{line.itemName} · {line.quantity} × {rupees(line.unitPriceCents)}</span>
                      <strong>{rupees(line.lineTotalCents)}</strong>
                    </div>
                  ))}
                  <div className="detail-total"><span>Total</span><strong>{rupees(detail.totalCents)}</strong></div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {message && <p className="ok" role="status">{message}</p>}
      {error && <p className="save-error" role="alert">{error}</p>}
      {shortages.length > 0 && (
        <ul className="shortage-list">
          {shortages.map((s) => (
            <li key={s.itemId}>{s.name}: requested {s.requested}, only {s.available} in stock</li>
          ))}
        </ul>
      )}
    </section>
  );
}
