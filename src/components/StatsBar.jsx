import { useTargetSummary } from "../store/targetStore";
import { formatConnectionLabel, formatNumber } from "../utils/formatters";

export default function StatsBar() {
  const summary = useTargetSummary();

  return (
    <header className="stats-bar">
      <div>
        <span className="stats-label">Stream</span>
        <strong>{formatConnectionLabel(summary.connection.status)}</strong>
      </div>
      <div>
        <span className="stats-label">Total</span>
        <strong>{formatNumber(summary.total)}</strong>
      </div>
      <div>
        <span className="stats-label">Flying</span>
        <strong>{formatNumber(summary.flying)}</strong>
      </div>
      <div>
        <span className="stats-label">Last Batch</span>
        <strong>{formatNumber(summary.lastBatchSize)}</strong>
      </div>
      <div>
        <span className="stats-label">Mode</span>
        <strong>{summary.connection.mode.toUpperCase()}</strong>
      </div>
    </header>
  );
}
