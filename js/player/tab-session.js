import { report } from './diagnostics.js';

// A same-origin frame exposes only its own session operations to the workspace.
// Native access is still checked for each path by the desktop bridge.
export const tabSession = Symbol.for('hamza.tabSession');
export const sessionKey = 'hamza_tabs_v1';

export function snapshotTab(state, track, media) {
  if (!track?.fullPath) return null;
  const list = state.activeSavedPlaylistId;
  return {
    list, folder: state.nativeFolderPath, label: state.folderName,
    paths: list ? [] : state.allTracks.map(t => t.fullPath).filter(Boolean),
    path: track.fullPath, key: track.key, name: track.name,
    time: state.pendingSeekTime ?? media.currentTime, playing: !media.paused && !media.ended,
    sort: state.sortMode, mode: state.playlistMode, display: state.videoDisplayMode
  };
}

export function parseSession(raw) {
  if (!raw) return null;
  let value;
  try { value = JSON.parse(raw); }
  catch (error) { report('tabs.parse', error); return null; }
  const { tabs, active } = value || {};
  if (!Array.isArray(tabs) || tabs.length < 2 || tabs.length > 100 ||
      !Number.isInteger(active) || active < 0 || active >= tabs.length) return null;
  const valid = s => typeof s === 'string' && s.length <= 8192 && !s.includes('\0');
  const result = tabs.map(tab => {
    if (!tab || !valid(tab.path) || !tab.path || !Array.isArray(tab.paths) ||
        !tab.paths.every(valid)) return null;
    return {
      list: valid(tab.list) ? tab.list : null,
      folder: valid(tab.folder) ? tab.folder : '',
      label: valid(tab.label) ? tab.label : '',
      paths: tab.paths, path: tab.path,
      key: valid(tab.key) ? tab.key : '', name: valid(tab.name) ? tab.name : '',
      time: Number.isFinite(tab.time) && tab.time >= 0 ? tab.time : 0,
      playing: tab.playing === true,
      display: tab.display === 'audio' ? 'audio' : 'video',
      sort: ['custom','asc','desc','type','duration'].includes(tab.sort) ? tab.sort : 'asc',
      mode: ['audio','video'].includes(tab.mode) ? tab.mode : 'all'
    };
  });
  return result.some(Boolean) ? { tabs: result, active } : null;
}

export function workspaceSession({ tabs, activeId, create, activate, win }) {
  let previous, timer, started = false;
  const player = tab => tab.iframe.contentWindow?.[tabSession];
  try {
    previous = parseSession(win.localStorage.getItem(sessionKey));
  } catch (error) { report('tabs.read', error); }

  function save() {
    win.clearTimeout(timer);
    if (!started || tabs.some(tab => tab.restoring)) return;
    // No path serialization is needed during ordinary single-tab playback.
    if (tabs.length < 2) {
      try { win.localStorage.removeItem(sessionKey); } catch (error) { report('tabs.clear', error); }
      return;
    }
    try {
      const entries = tabs.map(tab => player(tab)?.read() || null);
      if (!entries.some(Boolean)) {
        win.localStorage.removeItem(sessionKey);
      } else {
        const active = Math.max(0, tabs.findIndex(tab => tab.id === activeId()));
        win.localStorage.setItem(sessionKey, JSON.stringify({ tabs: entries, active }));
      }
    } catch (error) { report('tabs.save', error); }
  }
  function changed() {
    if (tabs.some(tab => tab.hasMedia)) started = true;
    if (!started) return;
    win.clearTimeout(timer);
    timer = win.setTimeout(save, 400);
  }
  function forget() {
    previous = null;
    started = false;
    win.clearTimeout(timer);
    try { win.localStorage.removeItem(sessionKey); }
    catch (error) { report('tabs.clear', error); }
    for (const tab of tabs) player(tab)?.dismiss();
  }

  // Keep the previous session independent of autosaves from the new blank tab.
  function ready(tab) {
    if (tab.restoring) {
      const { entry, selected } = tab.restoring;
      Promise.resolve(player(tab).restore(entry, selected))
        .catch(error => report('tabs.restore', error))
        .finally(() => { delete tab.restoring; changed(); });
    } else if (!started && previous && tab === tabs[0] && !tab.pendingExternalPaths) {
      player(tab)?.offer(previous.tabs.length);
    }
  }
  function restore(requester) {
    if (!previous || requester !== tabs[0] || requester.hasMedia) return;
    const session = previous;
    previous = null;
    started = true;
    // Reuse the startup tab, retain empty tabs, and never replace later media.
    const targets = session.tabs.map((entry, i) => {
      const tab = i === 0 ? requester : create({ activate: false });
      tab.restoring = { entry, selected: session.active === i };
      return tab;
    });
    activate(targets[session.active].id);
    ready(requester);
  }

  win.addEventListener('pagehide', save);
  win.addEventListener('beforeunload', save);
  win.document.addEventListener('visibilitychange', () => { if (win.document.hidden) save(); });
  return { ready, restore, changed, save, forget };
}
