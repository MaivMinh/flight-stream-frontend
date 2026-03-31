import { useEffect, useMemo, useState } from "react";
import { useTargetById, useTargetSummary } from "../store/targetStore";
import {
  formatAngularVelocity,
  formatConnectionLabel,
  formatMeters,
  formatNumber,
  formatRelativeTime,
  formatVelocity,
} from "../utils/formatters";

const FILTER_OPTIONS = ["ALL", "ALLY", "ENEMY", "UNDEFINED"];
const FILTER_LABELS = {
  ALL: "Tất cả",
  ALLY: "Đồng minh",
  ENEMY: "Địch",
  UNDEFINED: "Chưa xác định",
};

function MetricCard({ label, value, tone = "neutral" }) {
  return (
    <div className={`metric-card metric-${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default function ControlPanel({
  filterType,
  onFilterChange,
  highlightedId,
  onHighlight,
  onOpenHistory,
}) {
  const summary = useTargetSummary();
  const highlightedTarget = useTargetById(highlightedId);
  const [searchValue, setSearchValue] = useState(
    highlightedId !== null ? String(highlightedId) : "",
  );

  useEffect(() => {
    setSearchValue(highlightedId !== null ? String(highlightedId) : "");
  }, [highlightedId]);

  const connectionLabel = formatConnectionLabel(summary.connection.status);
  const connectionTone = summary.connection.status === "open" ? "live" : "warn";

  const selectedRows = useMemo(() => {
    if (!highlightedTarget) {
      return [];
    }

    return [
      ["Loại", highlightedTarget.type],
      ["Trạng thái", highlightedTarget.status],
      ["Độ cao", formatMeters(highlightedTarget.alt)],
      ["Vận tốc", formatVelocity(highlightedTarget.velocity)],
      ...(highlightedTarget.angularVelocity !== null
        ? [["Vận tốc góc", formatAngularVelocity(highlightedTarget.angularVelocity)]]
        : []),
      ...(highlightedTarget.centerLat !== null
        ? [["Vĩ độ tâm", highlightedTarget.centerLat.toFixed(5)]]
        : []),
      ...(highlightedTarget.centerLon !== null
        ? [["Kinh độ tâm", highlightedTarget.centerLon.toFixed(5)]]
        : []),
      ...(highlightedTarget.radius !== null
        ? [["Bán kính", formatMeters(highlightedTarget.radius)]]
        : []),
      ...(highlightedTarget.endLat !== null
        ? [["Vĩ độ đích", highlightedTarget.endLat.toFixed(4)]]
        : []),
      ...(highlightedTarget.endLon !== null
        ? [["Kinh độ đích", highlightedTarget.endLon.toFixed(4)]]
        : []),
      ...(highlightedTarget.nextLat !== null
        ? [["Vĩ độ kế tiếp", highlightedTarget.nextLat.toFixed(4)]]
        : []),
      ...(highlightedTarget.nextLon !== null
        ? [["Kinh độ kế tiếp", highlightedTarget.nextLon.toFixed(4)]]
        : []),
      ["Cập nhật", formatRelativeTime(highlightedTarget.timestamp)],
      ["Vị trí", `${highlightedTarget.lat.toFixed(5)}, ${highlightedTarget.lon.toFixed(5)}`],
    ];
  }, [highlightedTarget]);

  function handleSubmit(event) {
    event.preventDefault();
    const nextId = searchValue.trim();
    onHighlight(nextId === "" ? null : Number(nextId));
  }

  return (
    <aside className="control-panel">
      <div className="panel-section brand-block">
        <h2>Theo dõi thời gian thực</h2>
      </div>

      <div className="panel-section">
        <div className="status-row">
          <span className={`status-pill status-${connectionTone}`}>{connectionLabel}</span>
        </div>
        <div className="metrics-grid">
          <MetricCard label="Mục tiêu" value={formatNumber(summary.total)} tone="neutral" />
          <MetricCard label="Đồng minh" value={formatNumber(summary.ally)} tone="ally" />
          <MetricCard label="Địch" value={formatNumber(summary.enemy)} tone="enemy" />
          <MetricCard label="Chưa xác định" value={formatNumber(summary.undefined)} tone="warn" />
        </div>
      </div>

      <div className="panel-section">
        <label className="field-label">Lọc theo loại</label>
        <div className="segmented-control">
          {FILTER_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              className={option === filterType ? "segment active" : "segment"}
              onClick={() => onFilterChange(option)}
            >
              {FILTER_LABELS[option]}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-section">
        <label className="field-label">Đánh dấu mục tiêu</label>
        <form className="search-row" onSubmit={handleSubmit}>
          <input
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value.replace(/[^0-9]/g, ""))}
            placeholder="Nhập ID mục tiêu"
            inputMode="numeric"
          />
          <button type="submit">Khóa</button>
        </form>
        <button type="button" className="clear-button" onClick={() => onHighlight(null)}>
          Bỏ đánh dấu
        </button>
        {highlightedId !== null && (
          <button type="button" className="history-button" onClick={onOpenHistory}>
            Lịch sử bay
          </button>
        )}
      </div>

      <div className="panel-section detail-section">
        <div className="detail-header">
          <div>
            <label className="field-label">Mục tiêu đang chọn</label>
            <h3>{highlightedId !== null ? `#${highlightedId}` : "Chưa chọn mục tiêu"}</h3>
          </div>
          {highlightedTarget && (
            <span className={`type-badge type-${highlightedTarget.type.toLowerCase()}`}>
              {highlightedTarget.type}
            </span>
          )}
        </div>

        {highlightedTarget ? (
          <div className="detail-grid">
            {selectedRows.map(([label, value]) => (
              <div key={label} className="detail-row">
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-state">
            {highlightedId !== null
              ? "Mục tiêu chưa có trong store hoặc chưa nhận batch tương ứng."
              : "Bấm marker trên bản đồ hoặc nhập ID để khóa mục tiêu."}
          </p>
        )}
      </div>

      {summary.connection.lastError && summary.connection.status !== "open" && (
        <div className="panel-section error-box">{summary.connection.lastError}</div>
      )}
    </aside>
  );
}
