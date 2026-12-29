import { pathKey } from './restore.js';

export function folderKey(path) {
  return pathKey(path).replace(/\\+$/, '') + '\\';
}

export function savedRows(list) {
  const meta = list.trackMeta || [];
  if (!list.nativeFilePaths?.length) return meta;
  const byPath = new Map(meta.map(item => [pathKey(item.fullPath), item]));
  return list.nativeFilePaths.map((fullPath, i) =>
    byPath.get(pathKey(fullPath)) || { fullPath, key: list.trackKeys?.[i] });
}

// Keep the snapshot in memory only. A tab still playing the old files must
// never put removed items back into a playlist refreshed by another tab.
export function sameSnapshot(before, after) {
  if (!before || !after || before.id !== after.id) return false;
  const paths = before.nativeFilePaths || [];
  return folderKey(before.nativeFolderPath) === folderKey(after.nativeFolderPath)
    && paths.length === (after.nativeFilePaths?.length || 0)
    && paths.every((p, i) => p === after.nativeFilePaths[i]);
}

export function sameFile(a, b) {
  return !!a?.fullPath && pathKey(a.fullPath) === pathKey(b?.fullPath)
    && !(a.size && b.size && a.size !== b.size)
    && !(a.mtimeMs && b.mtimeMs && a.mtimeMs !== b.mtimeMs);
}

export function mergeFolder(previous, scanned) {
  const pending = new Map(scanned.map(item => [pathKey(item.fullPath), item]));
  const tracks = [];
  const used = new Set();
  let removed = 0;
  function append(item, old) {
    const unchanged = sameFile(old, item);
    let key = unchanged && old.key || item.key;
    if (used.has(key)) key = item.key;
    for (let n = 2; used.has(key); n++) key = item.key + '#' + n;
    used.add(key);
    tracks.push({ ...item, key, duration: item.duration || (unchanged && old.duration) || null });
  }
  for (const old of previous) {
    const id = pathKey(old.fullPath);
    const next = pending.get(id);
    if (!next) {
      removed++;
      continue;
    }
    append(next, old);
    pending.delete(id);
  }
  for (const next of pending.values()) append(next);
  return { tracks, added: pending.size, removed };
}

export function refreshResume(list, previous, tracks) {
  const old = previous.find(row => row.key === list.lastTrackKey);
  const match = tracks.find(row => sameFile(old, row));
  const target = match || tracks[0];
  list.lastTrackKey = target?.key || '';
  list.lastTrackName = target?.name || '';
  if (!match) list.lastTime = 0;
}
