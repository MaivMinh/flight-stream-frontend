const DEFAULT_WS_URL =
  import.meta.env.VITE_TARGET_WS_URL ?? "ws://localhost:8080/ws/events";
const ENABLE_MOCK = import.meta.env.VITE_ENABLE_WS_MOCK === "true";
const MOCK_TOTAL_TARGETS = Number(import.meta.env.VITE_MOCK_TARGET_COUNT ?? 12000);
const MOCK_UPDATE_BATCH = Number(import.meta.env.VITE_MOCK_UPDATE_BATCH ?? 1800);
const MOCK_INTERVAL_MS = Number(import.meta.env.VITE_MOCK_INTERVAL_MS ?? 250);

function parseBatch(rawMessage) {
  try {
    const payload = JSON.parse(rawMessage);

    if (Array.isArray(payload)) {
      return payload;
    }

    if (Array.isArray(payload?.data)) {
      return payload.data;
    }

    if (Array.isArray(payload?.targets)) {
      return payload.targets;
    }
  } catch (error) {
    console.error("Invalid websocket payload", error);
  }

  return [];
}

function createSeedTargets(total) {
  const centerLat = 21.0285;
  const centerLon = 105.8542;
  const targets = new Array(total);

  for (let index = 0; index < total; index += 1) {
    const ring = 0.35 + (index % 800) * 0.00022;
    const angle = (index / 37) % (Math.PI * 2);

    targets[index] = {
      id: 100000 + index,
      lat: centerLat + Math.sin(angle) * ring,
      lon: centerLon + Math.cos(angle) * ring,
      alt: 8500 + (index % 120) * 55,
      velocity: 180 + (index % 80) * 3,
      type: index % 4 === 0 ? "ENEMY" : "ALLY",
      status: "FLYING",
      timestamp: Math.floor(Date.now() / 1000),
    };
  }

  return targets;
}

function startMockStream({ onBatch, onStatusChange }) {
  let tick = 0;
  const targets = createSeedTargets(MOCK_TOTAL_TARGETS);
  const initialChunkSize = 2000;
  let intervalId = null;
  let cancelled = false;

  onStatusChange({
    status: "open",
    endpoint: DEFAULT_WS_URL,
    connectedAt: Date.now(),
    retryCount: 0,
    lastError: "",
    mode: "mock",
  });

  for (let start = 0; start < targets.length; start += initialChunkSize) {
    onBatch(targets.slice(start, start + initialChunkSize));
  }

  intervalId = window.setInterval(() => {
    if (cancelled) {
      return;
    }

    tick += 1;
    const batch = [];
    const currentTs = Math.floor(Date.now() / 1000);

    for (let index = 0; index < MOCK_UPDATE_BATCH; index += 1) {
      const targetIndex = (tick * MOCK_UPDATE_BATCH + index * 13) % targets.length;
      const target = targets[targetIndex];
      const drift = ((index % 9) - 4) * 0.00028;
      const arc = tick * 0.025 + index * 0.008;

      target.lat += Math.sin(arc) * 0.00055 + drift * 0.08;
      target.lon += Math.cos(arc) * 0.00055 - drift * 0.08;
      target.alt += Math.sin(arc) * 18;
      target.velocity += Math.cos(arc) * 3;
      target.timestamp = currentTs;
      target.status = index % 60 === 0 ? "TURNING" : "FLYING";

      batch.push({ ...target });
    }

    onBatch(batch);
  }, MOCK_INTERVAL_MS);

  return {
    close() {
      cancelled = true;
      if (intervalId) {
        window.clearInterval(intervalId);
      }
    },
  };
}

export function connectTargetStream({ onBatch, onStatusChange }) {
  if (ENABLE_MOCK) {
    return startMockStream({ onBatch, onStatusChange });
  }

  let socket = null;
  let reconnectTimer = null;
  let stopped = false;
  let retryCount = 0;

  const connect = () => {
    if (stopped) {
      return;
    }

    onStatusChange({
      status: retryCount === 0 ? "connecting" : "reconnecting",
      endpoint: DEFAULT_WS_URL,
      retryCount,
      mode: "live",
    });

    socket = new WebSocket(DEFAULT_WS_URL);

    socket.onopen = () => {
      retryCount = 0;
      onStatusChange({
        status: "open",
        endpoint: DEFAULT_WS_URL,
        connectedAt: Date.now(),
        retryCount,
        lastError: "",
        mode: "live",
      });
    };

    socket.onmessage = (event) => {
      const batch = parseBatch(event.data);
      if (batch.length > 0) {
        onBatch(batch);
      }
    };

    socket.onerror = () => {
      onStatusChange({
        status: "error",
        endpoint: DEFAULT_WS_URL,
        retryCount,
        lastError: "WebSocket transport error",
        mode: "live",
      });
    };

    socket.onclose = (event) => {
      if (stopped) {
        return;
      }

      retryCount += 1;
      onStatusChange({
        status: "reconnecting",
        endpoint: DEFAULT_WS_URL,
        retryCount,
        lastError: event.reason || `Socket closed (${event.code})`,
        mode: "live",
      });

      const backoffMs = Math.min(1000 * 2 ** Math.min(retryCount, 4), 10000);
      reconnectTimer = window.setTimeout(connect, backoffMs);
    };
  };

  connect();

  return {
    close() {
      stopped = true;
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
      }
      if (socket && socket.readyState < WebSocket.CLOSING) {
        socket.close(1000, "Client shutdown");
      }
    },
  };
}
