export function createRateLimiter({ limit = 20, windowMs = 60 * 60 * 1000, maxKeys = 1000, now = Date.now } = {}) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError("limit must be a positive integer");
  if (!Number.isFinite(windowMs) || windowMs <= 0) throw new RangeError("windowMs must be positive");
  if (!Number.isInteger(maxKeys) || maxKeys < 1) throw new RangeError("maxKeys must be a positive integer");

  const hits = new Map();

  return {
    allow(key) {
      const timestamp = now();
      const cutoff = timestamp - windowMs;

      for (const [storedKey, timestamps] of hits) {
        if (timestamps.at(-1) <= cutoff) hits.delete(storedKey);
      }

      const timestamps = hits.get(key) || [];
      if (timestamps.length >= limit) return false;
      if (!hits.has(key) && hits.size >= maxKeys) return false;

      timestamps.push(timestamp);
      hits.set(key, timestamps);
      return true;
    }
  };
}
