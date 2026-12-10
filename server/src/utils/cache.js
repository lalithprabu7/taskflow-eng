const MAX_ENTRIES = 250;
const store = new Map();
let hits = 0;
let misses = 0;

export function wsCacheKey(workspaceId, suffix) {
  return `ws:${workspaceId ? workspaceId.toString() : 'global'}:${suffix}`;
}

export function getCached(key) {
  const entry = store.get(key);
  if (!entry) {
    misses += 1;
    return null;
  }
  if (Date.now() >= entry.expiresAt) {
    store.delete(key);
    misses += 1;
    return null;
  }
  hits += 1;
  return entry.value;
}

export function setCached(key, value, ttlMs = 5000) {
  if (store.size >= MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) store.delete(oldestKey);
  }
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

export function invalidateWorkspaceCache(workspaceId) {
  const prefix = `ws:${workspaceId ? workspaceId.toString() : 'global'}:`;
  for (const k of store.keys()) {
    if (k.startsWith(prefix)) {
      store.delete(k);
    }
  }
}

export function getCacheStats() {
  const total = hits + misses;
  return {
    entries: store.size,
    hits,
    misses,
    hitRatePct: total > 0 ? Math.round((hits / total) * 100) : 0,
  };
}
