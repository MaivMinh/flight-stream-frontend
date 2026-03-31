import axios from "axios";

const TRACKING_API_BASE_URL = "http://103.90.224.152:80";
const UNIX_MS_THRESHOLD = 1e12;

function normalizeTimestampMs(timestamp) {
  const value = Number(timestamp);

  if (Number.isFinite(value) && value > 0) {
    return value < UNIX_MS_THRESHOLD ? Math.round(value * 1000) : value;
  }

  const parsed = Date.parse(timestamp);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeCoordinate(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : null;
}

function normalizeDayOffset(day) {
  const numericDay = Number(day);

  if (!Number.isInteger(numericDay)) {
    return 0;
  }

  return Math.min(7, Math.max(0, numericDay));
}

function pickHistoryArray(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (!payload || typeof payload !== "object") {
    return [];
  }

  const candidateKeys = [
    "data",
    "history",
    "histories",
    "positions",
    "points",
    "records",
    "items",
    "trackingHistory",
    "trackingPositions",
  ];

  for (const key of candidateKeys) {
    if (Array.isArray(payload[key])) {
      return payload[key];
    }
  }

  for (const value of Object.values(payload)) {
    if (Array.isArray(value)) {
      return value;
    }
  }

  return [];
}

function normalizeHistoryPoint(point, index) {
  const lat = normalizeCoordinate(
    point?.lat ?? point?.latitude ?? point?.centerLat ?? point?.y,
  );
  const lon = normalizeCoordinate(
    point?.lon ?? point?.lng ?? point?.longitude ?? point?.centerLon ?? point?.x,
  );

  if (lat === null || lon === null) {
    return null;
  }

  const timestamp = normalizeTimestampMs(
    point?.timestamp ?? point?.recordedAt ?? point?.createdAt ?? point?.updatedAt ?? point?.time,
  );
  const altitude = normalizeCoordinate(point?.alt ?? point?.altitude ?? point?.height);
  const velocity = normalizeCoordinate(point?.velocity ?? point?.speed);
  const rawId = Number(point?.id ?? point?.trackingId ?? point?.positionId);

  return {
    id: Number.isFinite(rawId) ? rawId : index + 1,
    pointKey: `history-point-${Number.isFinite(rawId) ? rawId : "auto"}-${index + 1}`,
    seq: index + 1,
    lat,
    lon,
    altitude,
    velocity,
    timestamp,
    raw: point,
  };
}

export async function fetchTargetTrackingHistory(targetId, day, signal) {
  const response = await axios.get(
    `${TRACKING_API_BASE_URL}/api/tracking/targets/${targetId}`,
    {
      params: { day: normalizeDayOffset(day) },
      signal,
    },
  );
  const rawHistory = pickHistoryArray(response.data);

  return rawHistory
    .map((point, index) => normalizeHistoryPoint(point, index))
    .filter(Boolean)
    .sort((firstPoint, secondPoint) => {
      const firstTime = firstPoint.timestamp ?? 0;
      const secondTime = secondPoint.timestamp ?? 0;
      return secondTime - firstTime;
    });
}
