/**
 * Media Library Manager (Phase 3 Feature 6).
 *
 * Manages user-selected folders only (never scans the computer automatically).
 * Persists folder paths + cached file metadata, supports rescanning, folder removal,
 * search by filename, filter by media type (all/audio/video), and sort by
 * name, modification date (mtimeMs), or duration.
 */

import { stripExtension, normalizeFsPath } from '../utils/file-utils.js';

export function createLibraryManager({ getStore, persist }) {
  function getLibrary() {
    const store = getStore();
    if (!store.mediaLibrary || typeof store.mediaLibrary !== 'object') {
      store.mediaLibrary = { folders: [] };
    }
    if (!Array.isArray(store.mediaLibrary.folders)) {
      store.mediaLibrary.folders = [];
    }
    return store.mediaLibrary;
  }

  function normalizeScannedItems(rawEntries, folderPath) {
    if (!Array.isArray(rawEntries)) return [];
    const items = [];
    for (const entry of rawEntries) {
      if (!entry || !entry.name) continue;
      if (entry.kind !== 'audio' && entry.kind !== 'video') continue;
      items.push({
        name: String(entry.name),
        title: cleanText(entry.title, 260) || stripExtension(entry.name),
        kind: entry.kind,
        fullPath: entry.fullPath || null,
        relPath: entry.relPath || entry.name,
        folderPath: folderPath || null,
        size: Math.max(0, Number(entry.size) || 0),
        mtimeMs: Math.max(0, Number(entry.mtimeMs) || 0),
        duration:
          Number.isFinite(Number(entry.duration)) && Number(entry.duration) > 0
            ? Number(entry.duration)
            : null,
        artist: cleanText(entry.artist, 180),
        album: cleanText(entry.album, 180),
        genre: cleanText(entry.genre, 100),
        year: Number.isInteger(Number(entry.year)) && Number(entry.year) >= 1000 && Number(entry.year) <= 9999 ? Number(entry.year) : null,
        trackNumber: Number.isInteger(Number(entry.trackNumber)) && Number(entry.trackNumber) > 0 && Number(entry.trackNumber) <= 999 ? Number(entry.trackNumber) : null,
        artworkPath: cleanText(entry.artworkPath, 1024),
        codec: cleanText(entry.codec, 80),
        bitrate: Number.isFinite(Number(entry.bitrate)) && Number(entry.bitrate) > 0 ? Math.min(1000000, Number(entry.bitrate)) : null,
        sampleRate: Number.isFinite(Number(entry.sampleRate)) && Number(entry.sampleRate) > 0 ? Math.min(768000, Number(entry.sampleRate)) : null,
      });
    }
    return items;
  }

  function cleanText(value, maxLength) {
    return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
  }

  function addOrUpdateFolder(folderPath, folderName, rawEntries) {
    const cleanPath = String(folderPath || '').trim();
    if (!cleanPath) return null;

    const lib = getLibrary();
    const normTarget = normalizeFsPath(cleanPath);
    const existing = lib.folders.find((f) => normalizeFsPath(f.path) === normTarget);

    // Preserve probed metadata across rescans when the native scanner has not refreshed it yet.
    const metadataMap = new Map();
    if (existing && Array.isArray(existing.items)) {
      for (const it of existing.items) {
        if (it.fullPath) metadataMap.set(normalizeFsPath(it.fullPath), it);
      }
    }

    const items = normalizeScannedItems(rawEntries, cleanPath).map((it) => {
      const cached = it.fullPath ? metadataMap.get(normalizeFsPath(it.fullPath)) : null;
      if (cached) {
        for (const key of ['duration','artist','album','genre','year','trackNumber','artworkPath','codec','bitrate','sampleRate']) {
          const known = cached[key];
          const missing = it[key] === null || it[key] === undefined || it[key] === '';
          if (missing && known !== null && known !== undefined && known !== '') it[key] = known;
        }
      }
      return it;
    });

    const now = Date.now();
    if (existing) {
      existing.name = folderName || existing.name || cleanPath;
      existing.lastScannedAt = now;
      existing.items = items;
      persist();
      return existing;
    }

    const folderObj = {
      path: cleanPath,
      name: folderName || cleanPath.split(/[\\/]/).filter(Boolean).pop() || cleanPath,
      addedAt: now,
      lastScannedAt: now,
      items,
    };
    lib.folders.push(folderObj);
    persist();
    return folderObj;
  }

  function removeFolder(folderPath) {
    const lib = getLibrary();
    const normTarget = normalizeFsPath(folderPath);
    const idx = lib.folders.findIndex((f) => normalizeFsPath(f.path) === normTarget);
    if (idx === -1) return false;
    lib.folders.splice(idx, 1);
    persist();
    return true;
  }

  function updateItemDuration(fullPath, durationSec) {
    if (!fullPath || !Number.isFinite(durationSec) || durationSec <= 0) return false;
    const norm = normalizeFsPath(fullPath);
    const lib = getLibrary();
    let changed = false;
    for (const folder of lib.folders) {
      for (const item of Array.isArray(folder?.items) ? folder.items : []) {
        if (item.fullPath && normalizeFsPath(item.fullPath) === norm) {
          if (Math.abs((item.duration || 0) - durationSec) > 0.5) {
            item.duration = durationSec;
            changed = true;
          }
        }
      }
    }
    if (changed) persist();
    return changed;
  }

  function updateItemMetadata(fullPath, patch = {}) {
    if (typeof fullPath !== 'string' || !fullPath.trim() || !patch || typeof patch !== 'object' || Array.isArray(patch)) return false;
    const norm = normalizeFsPath(fullPath);
    const textFields = { artist: 180, album: 180, genre: 100, artworkPath: 1024, codec: 80 };
    const numericFields = { year: [1000, 9999], trackNumber: [1, 999], bitrate: [1, 1000000], sampleRate: [1, 768000] };
    const lib = getLibrary();
    let changed = false;
    for (const folder of lib.folders) for (const item of Array.isArray(folder?.items) ? folder.items : []) {
      if (!item.fullPath || normalizeFsPath(item.fullPath) !== norm) continue;
      for (const [key, max] of Object.entries(textFields)) {
        if (Object.prototype.hasOwnProperty.call(patch, key)) {
          const value = cleanText(patch[key], max);
          if (item[key] !== value) { item[key] = value; changed = true; }
        }
      }
      for (const [key, [min, max]] of Object.entries(numericFields)) {
        if (Object.prototype.hasOwnProperty.call(patch, key)) {
          const n = Number(patch[key]);
          const value = Number.isInteger(n) && n >= min && n <= max ? n : null;
          if (item[key] !== value) { item[key] = value; changed = true; }
        }
      }
    }
    if (changed) persist();
    return changed;
  }

  function getFolders() {
    return getLibrary().folders;
  }

  function queryItems({ search = '', type = 'all', sortBy = 'name', folderPath = '' } = {}) {
    const q = String(search || '').trim().toLowerCase();
    const normFolder = folderPath ? normalizeFsPath(folderPath) : '';
    const lib = getLibrary();

    const results = [];
    for (const folder of lib.folders) {
      if (normFolder && normalizeFsPath(folder.path) !== normFolder) continue;
      for (const item of Array.isArray(folder?.items) ? folder.items : []) {
        if (type === 'audio' && item.kind !== 'audio') continue;
        if (type === 'video' && item.kind !== 'video') continue;
        if (q) {
          const hay = [item.title, item.name, folder.name, item.artist, item.album, item.genre, item.codec].join(' ').toLowerCase();
          if (!hay.includes(q)) continue;
        }
        results.push({
          ...item,
          folderPath: folder.path,
          folderName: folder.name,
        });
      }
    }

    if (sortBy === 'date') {
      results.sort((a, b) => (b.mtimeMs || 0) - (a.mtimeMs || 0));
    } else if (sortBy === 'duration') {
      results.sort((a, b) => (b.duration || 0) - (a.duration || 0));
    } else if (sortBy === 'artist' || sortBy === 'album') {
      results.sort((a, b) => {
        const av = String(a[sortBy] || '').trim();
        const bv = String(b[sortBy] || '').trim();
        if (!av) return bv ? 1 : 0;
        if (!bv) return -1;
        return av.localeCompare(bv, undefined, { numeric: true, sensitivity: 'base' });
      });
    } else if (sortBy === 'year') {
      results.sort((a, b) => (b.year || 0) - (a.year || 0));
    } else {
      results.sort((a, b) =>
        String(a.title || a.name).localeCompare(String(b.title || b.name), undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      );
    }

    return results;
  }

  return {
    getFolders,
    addOrUpdateFolder,
    removeFolder,
    updateItemDuration,
    updateItemMetadata,
    queryItems,
  };
}
