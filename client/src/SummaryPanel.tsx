import { rupees, type Summary } from "./api";

export function SummaryPanel({ summary }: { summary: Summary | null }) {
  if (!summary) return <section className="card"><h2>Today</h2><p>Loading…</p></section>;
  return (
    <section className="dashboard">
      <div className="card today-card">
        <p className="eyebrow">Today · {summary.date}</p>
        <p className="big">{rupees(summary.totalSalesCents)}</p>
        <p className="muted">from {summary.billCount} bill(s)</p>
      </div>
      <div className="card stock-card">
        <h2>5 lowest stock</h2>
        {summary.lowestStock.length === 0 ? (
          <p className="muted">No items yet.</p>
        ) : (
          <div className="stock-grid">
            {summary.lowestStock.map((i) => (
              <article className="stock-mini" key={i.id}>
                <span>{i.name}</span>
                <strong className={i.stock === 0 ? "out" : ""}>{i.stock}</strong>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
