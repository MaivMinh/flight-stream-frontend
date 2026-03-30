import { useSyncExternalStore } from "react";

const EMPTY_ARRAY = [];
const DEFAULT_FILTER = "ALL";
const UNIX_MS_THRESHOLD = 1e12;
const LATENCY_WINDOW_MS = 1000;
const TERMINAL_TARGET_STATUSES = new Set([
  "COMPLETE",
  "COMPLETED",
  "DONE",
  "FINISH",
  "FINISHED",
]);

function nowTimestampMs() {
  return Date.now();
}

function normalizeTimestampMs(timestamp) {
  const value = Number(timestamp);

  if (!Number.isFinite(value) || value <= 0) {
    return nowTimestampMs();
  }

  return value < UNIX_MS_THRESHOLD ? Math.round(value * 1000) : value;
}

function normalizeTargetId(rawTarget) {
  const id = Number(rawTarget?.id);
  return Number.isFinite(id) ? id : null;
}

function normalizeTargetStatus(rawTarget) {
  return String(rawTarget?.status ?? "UNKNOWN").toUpperCase();
}

function isCompletedTarget(rawTarget) {
  return (
    rawTarget?.completed === true ||
    TERMINAL_TARGET_STATUSES.has(normalizeTargetStatus(rawTarget))
  );
}

function normalizeTarget(rawTarget) {
  if (!rawTarget || rawTarget.id === undefined || rawTarget.id === null) {
    return null;
  }

  const id = Number(rawTarget.id);
  const lat = Number(rawTarget.lat);
  const lon = Number(rawTarget.lon);
  const alt = Number(rawTarget.alt ?? 0);
  const velocity = Number(rawTarget.velocity ?? 0);
  const angularVelocity =
    rawTarget.angularVelocity === null || rawTarget.angularVelocity === undefined
      ? null
      : Number(rawTarget.angularVelocity);
  const centerLat =
    rawTarget.centerLat === null || rawTarget.centerLat === undefined
      ? null
      : Number(rawTarget.centerLat);
  const centerLon =
    rawTarget.centerLon === null || rawTarget.centerLon === undefined
      ? null
      : Number(rawTarget.centerLon);
  const radius =
    rawTarget.radius === null || rawTarget.radius === undefined ? null : Number(rawTarget.radius);
  const endLat =
    rawTarget.endLat === null || rawTarget.endLat === undefined ? null : Number(rawTarget.endLat);
  const endLon =
    rawTarget.endLon === null || rawTarget.endLon === undefined ? null : Number(rawTarget.endLon);
  const nextLat =
    rawTarget.nextLat === null || rawTarget.nextLat === undefined
      ? null
      : Number(rawTarget.nextLat);
  const nextLon =
    rawTarget.nextLon === null || rawTarget.nextLon === undefined
      ? null
      : Number(rawTarget.nextLon);

  if (!Number.isFinite(id) || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }

  return {
    id,
    lat,
    lon,
    alt: Number.isFinite(alt) ? alt : 0,
    velocity: Number.isFinite(velocity) ? velocity : 0,
    angularVelocity: Number.isFinite(angularVelocity) ? angularVelocity : null,
    centerLat: Number.isFinite(centerLat) ? centerLat : null,
    centerLon: Number.isFinite(centerLon) ? centerLon : null,
    radius: Number.isFinite(radius) ? radius : null,
    endLat: Number.isFinite(endLat) ? endLat : null,
    endLon: Number.isFinite(endLon) ? endLon : null,
    nextLat: Number.isFinite(nextLat) ? nextLat : null,
    nextLon: Number.isFinite(nextLon) ? nextLon : null,
    type: String(rawTarget.type ?? "UNKNOWN").toUpperCase(),
    status: String(rawTarget.status ?? "UNKNOWN").toUpperCase(),
    timestamp: normalizeTimestampMs(rawTarget.timestamp),
  };
}

class RealtimeTargetStore {
  constructor() {
    this.targets = new Map();
    this.pending = new Map();
    this.listeners = new Set();
    this.flushHandle = null;
    this.latencyWindowHandle = null;
    this.latencyWindow = null;
    this.revision = 0;
    this.summary = {
      total: 0,
      ally: 0,
      enemy: 0,
      undefined: 0,
      flying: 0,
      stale: 0,
      lastBatchSize: 0,
      averageLatencyMs: null,
      lastEventAt: 0,
      lastFlushAt: 0,
      latestSourceTimestamp: 0,
    };
    this.connection = {
      status: "idle",
      endpoint: "ws://103.90.224.152:80/ws/events",
      retryCount: 0,
      lastError: "",
      connectedAt: 0,
      mode: "live",
    };
    this.renderCache = {
      revision: -1,
      filterType: DEFAULT_FILTER,
      data: EMPTY_ARRAY,
    };
  }

  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getRevisionSnapshot = () => this.revision;

  emit() {
    this.revision += 1;
    for (const listener of this.listeners) {
      listener();
    }
  }

  updateConnection(patch) {
    this.connection = {
      ...this.connection,
      ...patch,
    };
    this.emit();
  }

  enqueueBatch(batch) {
    if (!Array.isArray(batch) || batch.length === 0) {
      return;
    }

    const eventAt = Date.now();
    let accepted = 0;
    let totalLatencyMs = 0;

    for (const rawTarget of batch) {
      const targetId = normalizeTargetId(rawTarget);
      const targetTimestamp = normalizeTimestampMs(rawTarget?.timestamp);

      if (targetId !== null && isCompletedTarget(rawTarget)) {
        this.pending.set(targetId, {
          action: "remove",
          id: targetId,
          timestamp: targetTimestamp,
        });
        totalLatencyMs += Math.max(0, eventAt - targetTimestamp);
        accepted += 1;
        continue;
      }

      const target = normalizeTarget(rawTarget);
      if (!target) {
        continue;
      }
      this.pending.set(target.id, {
        action: "upsert",
        target,
      });
      totalLatencyMs += Math.max(0, eventAt - target.timestamp);
      accepted += 1;
    }

    if (accepted === 0) {
      return;
    }

    this.summary.lastBatchSize = accepted;
    this.summary.lastEventAt = eventAt;
    this.recordLatencySample(eventAt, totalLatencyMs, accepted);

    if (this.flushHandle !== null) {
      return;
    }

    this.flushHandle = window.requestAnimationFrame(() => {
      this.flushHandle = null;
      this.flushPending();
    });
  }

  flushPending() {
    if (this.pending.size === 0) {
      return;
    }

    const pendingTargets = Array.from(this.pending.values());
    this.pending.clear();

    for (const pendingTarget of pendingTargets) {
      if (pendingTarget.action === "remove") {
        const previousTarget = this.targets.get(pendingTarget.id);
        if (!previousTarget) {
          continue;
        }

        this.targets.delete(pendingTarget.id);
        this.removeSummaryCounters(previousTarget);
        this.summary.latestSourceTimestamp = Math.max(
          this.summary.latestSourceTimestamp,
          pendingTarget.timestamp,
        );
        continue;
      }

      const nextTarget = pendingTarget.target;
      const previousTarget = this.targets.get(nextTarget.id);
      this.targets.set(nextTarget.id, nextTarget);
      this.updateSummaryCounters(previousTarget, nextTarget);
      this.summary.latestSourceTimestamp = Math.max(
        this.summary.latestSourceTimestamp,
        nextTarget.timestamp,
      );
    }

    this.summary.total = this.targets.size;
    this.summary.lastFlushAt = Date.now();
    this.summary.stale = this.countStaleTargets();
    this.renderCache.revision = -1;
    this.emit();
  }

  updateSummaryCounters(previousTarget, nextTarget) {
    if (!previousTarget) {
      this.incrementType(nextTarget.type, 1);
      this.incrementFlying(nextTarget.status, 1);
      return;
    }

    if (previousTarget.type !== nextTarget.type) {
      this.incrementType(previousTarget.type, -1);
      this.incrementType(nextTarget.type, 1);
    }

    if (previousTarget.status !== nextTarget.status) {
      this.incrementFlying(previousTarget.status, -1);
      this.incrementFlying(nextTarget.status, 1);
    }
  }

  incrementType(type, delta) {
    if (type === "ALLY") {
      this.summary.ally += delta;
      return;
    }

    if (type === "ENEMY") {
      this.summary.enemy += delta;
      return;
    }

    this.summary.undefined += delta;
  }

  incrementFlying(status, delta) {
    if (status === "FLYING") {
      this.summary.flying += delta;
    }
  }

  removeSummaryCounters(target) {
    this.incrementType(target.type, -1);
    this.incrementFlying(target.status, -1);
  }

  recordLatencySample(receivedAt, totalLatencyMs, count) {
    if (!this.latencyWindow || receivedAt - this.latencyWindow.startedAt >= LATENCY_WINDOW_MS) {
      this.flushLatencyWindow(receivedAt);
      this.latencyWindow = {
        startedAt: receivedAt,
        totalLatencyMs: 0,
        count: 0,
      };
      this.scheduleLatencyWindowCommit(receivedAt);
    }

    this.latencyWindow.totalLatencyMs += totalLatencyMs;
    this.latencyWindow.count += count;
  }

  flushLatencyWindow() {
    if (!this.latencyWindow || this.latencyWindow.count === 0) {
      if (this.latencyWindowHandle !== null) {
        window.clearTimeout(this.latencyWindowHandle);
        this.latencyWindowHandle = null;
      }
      this.latencyWindow = null;
      return;
    }

    if (this.latencyWindowHandle !== null) {
      window.clearTimeout(this.latencyWindowHandle);
      this.latencyWindowHandle = null;
    }

    const previousAverage = this.summary.averageLatencyMs;

    if (this.latencyWindow?.count > 0) {
      this.summary.averageLatencyMs = Math.round(
        this.latencyWindow.totalLatencyMs / this.latencyWindow.count,
      );
      this.latencyWindow = null;
    } else {
      this.summary.averageLatencyMs = null;
    }

    if (previousAverage !== this.summary.averageLatencyMs) {
      this.emit();
    }
  }

  scheduleLatencyWindowCommit(currentTime) {
    if (!this.latencyWindow) {
      return;
    }

    const commitInMs = Math.max(
      0,
      this.latencyWindow.startedAt + LATENCY_WINDOW_MS - currentTime,
    );

    this.latencyWindowHandle = window.setTimeout(() => {
      this.flushLatencyWindow();
    }, commitInMs);
  }

  countStaleTargets() {
    const currentTs = nowTimestampMs();
    let stale = 0;

    for (const target of this.targets.values()) {
      if (currentTs - target.timestamp > 5000) {
        stale += 1;
      }
    }

    return stale;
  }

  getRenderableTargets(filterType = DEFAULT_FILTER) {
    if (
      this.renderCache.revision === this.revision &&
      this.renderCache.filterType === filterType
    ) {
      return this.renderCache.data;
    }

    const data = [];

    for (const target of this.targets.values()) {
      if (filterType !== DEFAULT_FILTER && target.type !== filterType) {
        continue;
      }
      data.push(target);
    }

    this.renderCache = {
      revision: this.revision,
      filterType,
      data,
    };

    return data;
  }

  getTargetById(id) {
    if (id === null || id === undefined || id === "") {
      return null;
    }

    return this.targets.get(Number(id)) ?? null;
  }

  getSummary() {
    return {
      ...this.summary,
      connection: this.connection,
    };
  }
}

export const targetStore = new RealtimeTargetStore();

export function useTargetRevision() {
  return useSyncExternalStore(
    targetStore.subscribe,
    targetStore.getRevisionSnapshot,
    targetStore.getRevisionSnapshot,
  );
}

export function useRenderableTargets(filterType = DEFAULT_FILTER) {
  useTargetRevision();
  return targetStore.getRenderableTargets(filterType);
}

export function useTargetSummary() {
  useTargetRevision();
  return targetStore.getSummary();
}

export function useTargetById(id) {
  useTargetRevision();
  return targetStore.getTargetById(id);
}
