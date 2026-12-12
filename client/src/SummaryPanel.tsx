import { rupees, type Summary } from "./api";

export function SummaryPanel({ summary }: { summary: Summary | null }) {
  if (!summary) return <section><h2>Today</h2><p>Loading…</p></section>;
  return (
    <section>
      <h2>Today ({summary.date})</h2>
      <p className="big">{rupees(summary.totalSalesCents)} <small>from {summary.billCount} bill(s)</small></p>
      <h3>5 lowest-stock items</h3>
      {summary.lowestStock.length === 0 ? (
        <p className="muted">No items yet.</p>
      ) : (
        <ol>
          {summary.lowestStock.map((i) => (
            <li key={i.id}>
              {i.name} — <strong className={i.stock === 0 ? "out" : ""}>{i.stock}</strong> left
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
