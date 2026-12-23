const MEMORY_CACHE = new Map();
const STORAGE_PREFIX = "av_swr:";

function buildKey(uid, key) {
  return `${STORAGE_PREFIX}${uid || "anon"}:${key}`;
}

function stripNonSerializable(value) {
  if (Array.isArray(value)) {
    return value.map(stripNonSerializable);
  }
  if (value && typeof value === "object") {
    // Convert Firestore Timestamps to ISO strings or plain { seconds, nanoseconds }
    if (typeof value.toDate === "function") {
      try {
        return value.toDate().toISOString();
      } catch {
        return null;
      }
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "_doc" || typeof v === "function") continue;
      out[k] = stripNonSerializable(v);
    }
    return out;
  }
  return value;
}

export function getSwrCache(uid, key) {
  if (!uid || !key) return null;
  const fullKey = buildKey(uid, key);
  if (MEMORY_CACHE.has(fullKey)) {
    return MEMORY_CACHE.get(fullKey);
  }
  try {
    const raw = localStorage.getItem(fullKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && "data" in parsed) {
      MEMORY_CACHE.set(fullKey, parsed);
      return parsed;
    }
  } catch {
    // ignore corrupted cache
  }
  return null;
}

export function setSwrCache(uid, key, data) {
  if (!uid || !key) return;
  const fullKey = buildKey(uid, key);
  const entry = {
    data: stripNonSerializable(data),
    updatedAt: Date.now(),
  };
  MEMORY_CACHE.set(fullKey, entry);
  try {
    localStorage.setItem(fullKey, JSON.stringify(entry));
  } catch {
    // ignore quota errors
  }
}

export function clearAllSwrCache() {
  MEMORY_CACHE.clear();
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}
