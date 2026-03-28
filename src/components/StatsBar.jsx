import { useTargetSummary } from "../store/targetStore";
import {
  formatConnectionLabel,
  formatLatency,
  formatNumber,
} from "../utils/formatters";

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
        <span className="stats-label">Avg Latency 1s</span>
        <strong>{formatLatency(summary.averageLatencyMs)}</strong>
      </div>
      <div>
        <span className="stats-label">Mode</span>
        <strong>{summary.connection.mode.toUpperCase()}</strong>
      </div>
    </header>
  );
}
