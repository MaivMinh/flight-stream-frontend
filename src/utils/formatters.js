export function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(Number(value ?? 0));
}

export function formatMeters(value) {
  return `${formatNumber(Math.round(Number(value ?? 0)))} m`;
}

export function formatVelocity(value) {
  return `${formatNumber(Math.round(Number(value ?? 0)))} m/s`;
}

export function formatAngularVelocity(value) {
  const angularVelocity = Number(value ?? 0);
  return `${Number.isFinite(angularVelocity) ? angularVelocity.toFixed(4) : "0.0000"} rad/s`;
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) {
    return "n/a";
  }

  const elapsedMs = Math.max(0, Date.now() - Number(timestamp));
  const seconds = Math.floor(elapsedMs / 1000);

  if (seconds < 1) {
    return "just now";
  }

  if (seconds < 60) {
    return `${seconds}s ago`;
  }

  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ago`;
}

export function formatLatency(value) {
  if (value === null || value === undefined || value === "") {
    return "n/a";
  }

  const latencyMs = Number(value);

  if (!Number.isFinite(latencyMs) || latencyMs < 0) {
    return "n/a";
  }

  if (latencyMs < 1000) {
    return `${Math.round(latencyMs)} ms`;
  }

  const seconds = latencyMs / 1000;
  return seconds < 10 ? `${seconds.toFixed(1)} s` : `${Math.round(seconds)} s`;
}

export function formatConnectionLabel(status) {
  switch (status) {
    case "open":
      return "LIVE";
    case "connecting":
      return "CONNECTING";
    case "reconnecting":
      return "RECONNECTING";
    case "error":
      return "ERROR";
    default:
      return "IDLE";
  }
}
