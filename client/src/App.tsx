import { useCallback, useEffect, useState } from "react";
import { api, type Item, type Summary } from "./api";
import { ItemsPanel } from "./ItemsPanel";
import { BillPanel } from "./BillPanel";
import { SummaryPanel } from "./SummaryPanel";

export function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"dashboard" | "items" | "bills">("dashboard");
  const [openBuilder, setOpenBuilder] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [i, s] = await Promise.all([api.items(), api.summary()]);
      setItems(i);
      setSummary(s);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reach the server");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">ShelfSmart</div>
        <nav className="tabs" aria-label="Main navigation">
          <button className={tab === "dashboard" ? "active" : ""} onClick={() => setTab("dashboard")}>Dashboard</button>
          <button className={tab === "items" ? "active" : ""} onClick={() => setTab("items")}>Items</button>
          <button className={tab === "bills" ? "active" : ""} onClick={() => setTab("bills")}>Bills</button>
        </nav>
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {tab === "dashboard" && (
        <div>
          <SummaryPanel summary={summary} />
          <button className="dashboard-create" onClick={() => { setOpenBuilder(true); setTab("bills"); }}>Create bill</button>
        </div>
      )}
      {tab === "items" && <ItemsPanel items={items} onChanged={refresh} />}
      {tab === "bills" && (
        <BillPanel
          items={items}
          onSaved={refresh}
          initiallyOpen={openBuilder}
          onBuilderOpened={() => setOpenBuilder(false)}
        />
      )}
    </main>
  );
}
