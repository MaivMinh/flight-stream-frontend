import { useTargetSummary } from "../store/targetStore";
import {
  formatConnectionLabel,
  formatLatency,
  formatNumber,
} from "../utils/formatters";

const MODE_LABELS = {
  live: "Trực tiếp",
  mock: "Giả lập",
};

export default function StatsBar() {
  const summary = useTargetSummary();

  return (
    <header className="stats-bar">
      <div>
        <span className="stats-label">Luồng</span>
        <strong>{formatConnectionLabel(summary.connection.status)}</strong>
      </div>
      <div>
        <span className="stats-label">Tổng</span>
        <strong>{formatNumber(summary.total)}</strong>
      </div>
      <div>
        <span className="stats-label">Đang bay</span>
        <strong>{formatNumber(summary.flying)}</strong>
      </div>
      <div>
        <span className="stats-label">Độ trễ</span>
        <strong>{formatLatency(summary.averageLatencyMs)}</strong>
      </div>
      <div>
        <span className="stats-label">Chế độ</span>
        <strong>{MODE_LABELS[summary.connection.mode] ?? summary.connection.mode.toUpperCase()}</strong>
      </div>
    </header>
  );
}
