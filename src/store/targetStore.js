import { useSyncExternalStore } from "react";

const EMPTY_ARRAY = [];
const DEFAULT_FILTER = "ALL";

function nowUnixSeconds() {
  return Math.floor(Date.now() / 1000);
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

  if (!Number.isFinite(id) || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }

  return {
    id,
    lat,
    lon,
    alt: Number.isFinite(alt) ? alt : 0,
    velocity: Number.isFinite(velocity) ? velocity : 0,
    type: String(rawTarget.type ?? "UNKNOWN").toUpperCase(),
    status: String(rawTarget.status ?? "UNKNOWN").toUpperCase(),
    timestamp: Number(rawTarget.timestamp ?? nowUnixSeconds()),
  };
}

class RealtimeTargetStore {
  constructor() {
    this.targets = new Map();
    this.pending = new Map();
    this.listeners = new Set();
    this.flushHandle = null;
    this.revision = 0;
    this.summary = {
      total: 0,
      ally: 0,
      enemy: 0,
      unknown: 0,
      flying: 0,
      stale: 0,
      lastBatchSize: 0,
      lastEventAt: 0,
      lastFlushAt: 0,
      latestSourceTimestamp: 0,
    };
    this.connection = {
      status: "idle",
      endpoint: "ws://localhost:8080/ws/events",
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

    for (const rawTarget of batch) {
      const target = normalizeTarget(rawTarget);
      if (!target) {
        continue;
      }
      this.pending.set(target.id, target);
      accepted += 1;
    }

    if (accepted === 0) {
      return;
    }

    this.summary.lastBatchSize = accepted;
    this.summary.lastEventAt = eventAt;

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

    for (const nextTarget of pendingTargets) {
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

    this.summary.unknown += delta;
  }

  incrementFlying(status, delta) {
    if (status === "FLYING") {
      this.summary.flying += delta;
    }
  }

  countStaleTargets() {
    const currentTs = nowUnixSeconds();
    let stale = 0;

    for (const target of this.targets.values()) {
      if (currentTs - target.timestamp > 5) {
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
