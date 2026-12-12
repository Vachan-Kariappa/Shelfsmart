import { useCallback, useEffect, useState } from "react";
import { api, type Item, type Summary } from "./api";
import { ItemsPanel } from "./ItemsPanel";
import { BillPanel } from "./BillPanel";
import { SummaryPanel } from "./SummaryPanel";

export function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");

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
    <main>
      <h1>ShelfSmart</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <SummaryPanel summary={summary} />
      <div className="columns">
        <BillPanel items={items} onSaved={refresh} />
        <ItemsPanel items={items} onChanged={refresh} />
      </div>
    </main>
  );
}
