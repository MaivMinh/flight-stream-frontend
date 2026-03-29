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
    return "không có";
  }

  const elapsedMs = Math.max(0, Date.now() - Number(timestamp));
  const seconds = Math.floor(elapsedMs / 1000);

  if (seconds < 1) {
    return "vừa xong";
  }

  if (seconds < 60) {
    return `${seconds} giây trước`;
  }

  const minutes = Math.floor(seconds / 60);
  return `${minutes} phút trước`;
}

export function formatLatency(value) {
  if (value === null || value === undefined || value === "") {
    return "không có";
  }

  const latencyMs = Number(value);

  if (!Number.isFinite(latencyMs) || latencyMs < 0) {
    return "không có";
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
      return "TRỰC TIẾP";
    case "connecting":
      return "ĐANG KẾT NỐI";
    case "reconnecting":
      return "ĐANG KẾT NỐI LẠI";
    case "error":
      return "LỖI";
    default:
      return "NHÀN RỖI";
  }
}
