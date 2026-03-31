import { useEffect, useMemo, useState } from "react";
import DeckGL from "@deck.gl/react";
import { BitmapLayer, ScatterplotLayer } from "@deck.gl/layers";
import { TileLayer } from "@deck.gl/geo-layers";
import { formatMeters, formatRelativeTime, formatVelocity } from "../utils/formatters";
import { fetchTargetTrackingHistory } from "../services/trackingApi";

const INITIAL_VIEW_STATE = {
  longitude: 105.8342,
  latitude: 21.0278,
  zoom: 8.5,
  minZoom: 2,
  maxZoom: 18,
  pitch: 0,
  bearing: 0,
};

const HISTORY_DAY_OPTIONS = Array.from({ length: 8 }, (_, day) => ({
  value: day,
  label: day === 0 ? "Hôm nay" : `${day} ngày trước`,
}));

function formatAbsoluteDateTime(timestamp) {
  if (!timestamp) {
    return "Không có thời gian";
  }

  return new Intl.DateTimeFormat("vi-VN", {
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(timestamp);
}

function formatOptionalMeters(value) {
  return value === null ? "Không có" : formatMeters(value);
}

function formatOptionalVelocity(value) {
  return value === null ? "Không có" : formatVelocity(value);
}

function formatHistoryDate(dayOffset) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - dayOffset);

  return new Intl.DateTimeFormat("vi-VN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function computeViewState(historyPoints, activePoint) {
  if (!Array.isArray(historyPoints) || historyPoints.length === 0) {
    return INITIAL_VIEW_STATE;
  }

  if (historyPoints.length === 1) {
    return {
      ...INITIAL_VIEW_STATE,
      longitude: historyPoints[0].lon,
      latitude: historyPoints[0].lat,
      zoom: 12.5,
    };
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;

  for (const point of historyPoints) {
    minLat = Math.min(minLat, point.lat);
    maxLat = Math.max(maxLat, point.lat);
    minLon = Math.min(minLon, point.lon);
    maxLon = Math.max(maxLon, point.lon);
  }

  const latDelta = Math.max(0.005, maxLat - minLat);
  const lonDelta = Math.max(0.005, maxLon - minLon);
  const maxDelta = Math.max(latDelta, lonDelta);
  const zoom = Math.max(6, Math.min(13, 9.5 - Math.log2(maxDelta * 20)));

  return {
    ...INITIAL_VIEW_STATE,
    longitude: activePoint?.lon ?? (minLon + maxLon) / 2,
    latitude: activePoint?.lat ?? (minLat + maxLat) / 2,
    zoom,
  };
}

export default function FlightHistoryDialog({ open, targetId, onClose }) {
  const [historyPoints, setHistoryPoints] = useState([]);
  const [selectedPointKey, setSelectedPointKey] = useState(null);
  const [selectedDay, setSelectedDay] = useState(0);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE);

  const activePoint = useMemo(
    () =>
      historyPoints.find((point) => point.pointKey === selectedPointKey) ?? historyPoints[0] ?? null,
    [historyPoints, selectedPointKey],
  );

  const selectedDayLabel =
    HISTORY_DAY_OPTIONS.find((option) => option.value === selectedDay)?.label ?? "Hôm nay";

  useEffect(() => {
    if (!open) {
      return;
    }

    setSelectedDay(0);
  }, [open]);

  useEffect(() => {
    if (!open || targetId === null || targetId === undefined) {
      return undefined;
    }

    const abortController = new AbortController();

    setStatus("loading");
    setError("");
    setHistoryPoints([]);
    setSelectedPointKey(null);

    fetchTargetTrackingHistory(targetId, selectedDay, abortController.signal)
      .then((nextHistoryPoints) => {
        setHistoryPoints(nextHistoryPoints);
        setSelectedPointKey(nextHistoryPoints[0]?.pointKey ?? null);
        setStatus("success");
      })
      .catch((requestError) => {
        if (abortController.signal.aborted) {
          return;
        }

        setStatus("error");
        setError(requestError?.message ?? "Không thể tải lịch sử bay.");
      });

    return () => abortController.abort();
  }, [open, selectedDay, targetId]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      return;
    }

    setViewState(computeViewState(historyPoints, activePoint));
  }, [activePoint, historyPoints, open]);

  const layers = useMemo(() => {
    if (!open) {
      return [];
    }

    const baseMapLayer = new TileLayer({
      id: "history-base-map",
      data: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      maxZoom: 19,
      minZoom: 0,
      tileSize: 256,
      renderSubLayers: (props) => {
        const {
          bbox: { west, south, east, north },
        } = props.tile;

        return new BitmapLayer(props, {
          data: null,
          image: props.data,
          bounds: [west, south, east, north],
          desaturate: 0.12,
        });
      },
    });

    const historyLayer = new ScatterplotLayer({
      id: "history-points",
      data: historyPoints,
      pickable: true,
      filled: true,
      stroked: true,
      radiusUnits: "pixels",
      radiusMinPixels: 5,
      radiusMaxPixels: 16,
      lineWidthUnits: "pixels",
      lineWidthMinPixels: 2,
      getPosition: (point) => [point.lon, point.lat],
      getFillColor: [40, 132, 255, 210],
      getLineColor: (point) =>
        point.pointKey === activePoint?.pointKey
          ? [222, 241, 255, 255]
          : [40, 132, 255, 255],
      getRadius: (point) => (point.pointKey === activePoint?.pointKey ? 9 : 6),
      updateTriggers: {
        getLineColor: [activePoint?.pointKey],
        getRadius: [activePoint?.pointKey],
      },
    });

    return [baseMapLayer, historyLayer];
  }, [activePoint?.pointKey, historyPoints, open]);

  if (!open) {
    return null;
  }

  return (
    <div className="history-dialog-backdrop" onClick={onClose} role="presentation">
      <section
        className="history-dialog"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="flight-history-title"
      >
        <div className="history-dialog-header">
          <div>
            <span className="field-label">Lịch sử theo dõi</span>
            <h2 id="flight-history-title">Lịch sử bay mục tiêu #{targetId}</h2>
          </div>
          <button type="button" className="history-dialog-close" onClick={onClose}>
            Đóng
          </button>
        </div>

        <div className="history-dialog-body">
          <div className="history-list-panel">
            <div className="history-filter-row">
              <div>
                <span className="field-label">Thời điểm lấy dữ liệu</span>
                <strong>{formatHistoryDate(selectedDay)}</strong>
              </div>
              <label className="history-filter-select-wrap">
                <select
                  aria-label="Chọn ngày lịch sử bay"
                  className="history-filter-select"
                  value={selectedDay}
                  onChange={(event) => setSelectedDay(Number(event.target.value))}
                >
                  {HISTORY_DAY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="history-list-summary">
              <span>{historyPoints.length} vị trí</span>
              {activePoint ? (
                <span>Đang chọn #{activePoint.seq}</span>
              ) : (
                <span>{selectedDayLabel}</span>
              )}
            </div>

            {status === "loading" && (
              <div className="history-state history-state-loading">
                Đang tải lịch sử bay cho {selectedDayLabel.toLowerCase()}...
              </div>
            )}

            {status === "error" && <div className="history-state history-state-error">{error}</div>}

            {status === "success" && historyPoints.length === 0 && (
              <div className="history-state">
                Không có dữ liệu lịch sử cho mục tiêu này ở mốc {selectedDayLabel.toLowerCase()}.
              </div>
            )}

            {historyPoints.length > 0 && (
              <div className="history-list">
                {historyPoints.map((point) => {
                  const isActive = point.pointKey === activePoint?.pointKey;

                  return (
                    <button
                      key={point.pointKey}
                      type="button"
                      className={isActive ? "history-item active" : "history-item"}
                      onClick={() => setSelectedPointKey(point.pointKey)}
                    >
                      <div className="history-item-top">
                        <strong>Điểm #{point.seq}</strong>
                        <span>{formatRelativeTime(point.timestamp)}</span>
                      </div>
                      <div className="history-item-grid">
                        <span>Tọa độ</span>
                        <strong>
                          {point.lat.toFixed(5)}, {point.lon.toFixed(5)}
                        </strong>
                        <span>Thời gian</span>
                        <strong>{formatAbsoluteDateTime(point.timestamp)}</strong>
                        <span>Độ cao</span>
                        <strong>{formatOptionalMeters(point.altitude)}</strong>
                        <span>Vận tốc</span>
                        <strong>{formatOptionalVelocity(point.velocity)}</strong>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="history-map-panel">
            <DeckGL
              controller
              layers={layers}
              style={{ width: "100%", height: "100%" }}
              viewState={viewState}
              onViewStateChange={({ viewState: nextViewState }) => setViewState(nextViewState)}
              onClick={({ object }) => {
                if (object) {
                  setSelectedPointKey(object.pointKey);
                }
              }}
              getCursor={({ isHovering }) => (isHovering ? "pointer" : "grab")}
            />

            <div className="history-map-overlay">
              <span className="history-map-dot" />
              Vị trí lịch sử của mục tiêu #{targetId}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
