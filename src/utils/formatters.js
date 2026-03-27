export function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(Number(value ?? 0));
}

export function formatMeters(value) {
  return `${formatNumber(Math.round(Number(value ?? 0)))} m`;
}

export function formatVelocity(value) {
  return `${formatNumber(Math.round(Number(value ?? 0)))} kt`;
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) {
    return "n/a";
  }

  const seconds = Math.max(0, Math.floor(Date.now() / 1000) - Number(timestamp));

  if (seconds < 1) {
    return "just now";
  }

  if (seconds < 60) {
    return `${seconds}s ago`;
  }

  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ago`;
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
