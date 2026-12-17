import { checkpoint } from './data.js';

// Keep scrubbing off the library write path. A change of queue must commit
// immediately. Within that queue merge rapid Next/Previous into one snapshot.
export function sessionWriter({ storage, state, media, track, snapshot, onFailure, clock = globalThis }) {
  let committedQueue;
  let pending;
  let last;
  function cancel() {
    if (pending !== undefined) clock.clearTimeout(pending);
    pending = undefined;
  }
  function committed() {
    cancel();
    committedQueue = state.allTracks;
    last = undefined;
  }
  function position(time = media.currentTime) {
    const item = track();
    if (!item || !Number.isFinite(time) || time < 0) return;
    const duration = Number.isFinite(media.duration) ? media.duration : 0;
    const stamp = Math.floor(time * 10);
    if (last?.key === item.key && last.stamp === stamp && last.duration === duration) return;
    try {
      checkpoint(storage(), item.key, time, duration, {
        base: state.savedSession?.trackKey,
        list: state.activeSavedPlaylistId || null,
        name: item.name,
        path: item.fullPath || ''
      });
      last = { key: item.key, stamp, duration };
    } catch (error) {
      onFailure(error);
    }
  }
  function selected(startTime) {
    if (state.allTracks !== committedQueue) return snapshot(startTime);
    cancel();
    position(startTime);
    pending = clock.setTimeout(() => {
      pending = undefined;
      snapshot();
    }, 1250);
  }
  return { position, selected, committed, cancel };
}
