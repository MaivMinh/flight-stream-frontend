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
}) {
  const summary = useTargetSummary();
  const highlightedTarget = useTargetById(highlightedId);
  const [searchValue, setSearchValue] = useState(highlightedId ? String(highlightedId) : "");

  useEffect(() => {
    setSearchValue(highlightedId ? String(highlightedId) : "");
  }, [highlightedId]);

  const connectionLabel = formatConnectionLabel(summary.connection.status);
  const connectionTone = summary.connection.status === "open" ? "live" : "warn";

  const selectedRows = useMemo(() => {
    if (!highlightedTarget) {
      return [];
    }

    return [
      ["Type", highlightedTarget.type],
      ["Status", highlightedTarget.status],
      ["Altitude", formatMeters(highlightedTarget.alt)],
      ["Velocity", formatVelocity(highlightedTarget.velocity)],
      ...(highlightedTarget.angularVelocity !== null
        ? [["Angular Velocity", formatAngularVelocity(highlightedTarget.angularVelocity)]]
        : []),
      ...(highlightedTarget.centerLat !== null
        ? [["Center Lat", highlightedTarget.centerLat.toFixed(5)]]
        : []),
      ...(highlightedTarget.centerLon !== null
        ? [["Center Lon", highlightedTarget.centerLon.toFixed(5)]]
        : []),
      ...(highlightedTarget.radius !== null
        ? [["Radius", formatMeters(highlightedTarget.radius)]]
        : []),
      ...(highlightedTarget.endLat !== null ? [["End Lat", highlightedTarget.endLat.toFixed(4)]] : []),
      ...(highlightedTarget.endLon !== null ? [["End Lon", highlightedTarget.endLon.toFixed(4)]] : []),
      ...(highlightedTarget.nextLat !== null
        ? [["Next Lat", highlightedTarget.nextLat.toFixed(4)]]
        : []),
      ...(highlightedTarget.nextLon !== null
        ? [["Next Lon", highlightedTarget.nextLon.toFixed(4)]]
        : []),
      ["Updated", formatRelativeTime(highlightedTarget.timestamp)],
      ["Position", `${highlightedTarget.lat.toFixed(5)}, ${highlightedTarget.lon.toFixed(5)}`],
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
        <h2>Realtime Tracking</h2>
      </div>

      <div className="panel-section">
        <div className="status-row">
          <span className={`status-pill status-${connectionTone}`}>{connectionLabel}</span>
        </div>
        <div className="metrics-grid">
          <MetricCard label="Targets" value={formatNumber(summary.total)} tone="neutral" />
          <MetricCard label="ALLY" value={formatNumber(summary.ally)} tone="ally" />
          <MetricCard label="ENEMY" value={formatNumber(summary.enemy)} tone="enemy" />
          <MetricCard label="UNDEFINED" value={formatNumber(summary.undefined)} tone="warn" />
        </div>
      </div>

      <div className="panel-section">
        <label className="field-label">Type filter</label>
        <div className="segmented-control">
          {FILTER_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              className={option === filterType ? "segment active" : "segment"}
              onClick={() => onFilterChange(option)}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-section">
        <label className="field-label">Highlight target</label>
        <form className="search-row" onSubmit={handleSubmit}>
          <input
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value.replace(/[^0-9]/g, ""))}
            placeholder="Enter target id"
            inputMode="numeric"
          />
          <button type="submit">Lock</button>
        </form>
        <button type="button" className="clear-button" onClick={() => onHighlight(null)}>
          Clear highlight
        </button>
      </div>

      <div className="panel-section detail-section">
        <div className="detail-header">
          <div>
            <label className="field-label">Selected target</label>
            <h3>{highlightedId ? `#${highlightedId}` : "No target selected"}</h3>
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
            {highlightedId
              ? "Target chưa có trong store hoặc chưa nhận batch tương ứng."
              : "Click marker trên map hoặc nhập id để lock target."}
          </p>
        )}
      </div>

      {summary.connection.lastError && summary.connection.status !== "open" && (
        <div className="panel-section error-box">{summary.connection.lastError}</div>
      )}
    </aside>
  );
}
