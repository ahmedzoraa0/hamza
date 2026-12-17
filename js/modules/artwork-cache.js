/**
 * Small in-memory LRU cache for embedded album-art data URLs.
 * Keys should include the media file's path and freshness metadata (mtime/size).
 * No artwork bytes or file paths are persisted to local storage.
 */
export function createArtworkCache(fetchArtwork, { maxEntries = 72 } = {}) {
  const limit = Math.max(1, Math.min(256, Math.floor(Number(maxEntries) || 72)));
  const entries = new Map();
  const pending = new Map();

  async function get(key, source = key) {
    if (typeof key !== 'string' || !key || key.length > 16384) return null;
    if (entries.has(key)) {
      const cached = entries.get(key);
      entries.delete(key);
      entries.set(key, cached);
      return cached;
    }
    if (pending.has(key)) return pending.get(key);
    if (typeof fetchArtwork !== 'function') return null;

    const request = Promise.resolve()
      .then(() => fetchArtwork(source))
      .then((value) => (
        typeof value === 'string' &&
        /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
          ? value
          : null
      ))
      .catch(() => null)
      .then((value) => {
        if (pending.get(key) !== request) return null;
        pending.delete(key);
        entries.set(key, value);
        while (entries.size > limit) entries.delete(entries.keys().next().value);
        return value;
      });
    pending.set(key, request);
    return request;
  }

  function clear() {
    entries.clear();
    pending.clear();
  }

  return { get, clear, size: () => entries.size };
}
