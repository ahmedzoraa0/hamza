/**
 * Native media shim.
 *
 * player-app.js uses `el.media` (the HTML media element) in ~180 places. Instead of rewriting them, the
 * shim shadows the element's own properties/methods on the *instance* while the native player is active:
 * reads come from native state, writes are forwarded to the native player, and native events are
 * re-dispatched as real DOM events on the element. `uninstall()` removes the shadows, so the element
 * is a normal element again (desktop / web / fallback path).
 *
 * `native` must implement: load(spec), play(), pause(), seek(seconds), setRate(r), setVolume(v), setMuted(m),
 * setLoop(bool), release(), and `onEvent(cb)` returning an unsubscribe function.
 * Native events: { type: 'ready'|'position'|'state'|'seeked'|'ended'|'error'|'tracks'|'cue', ... } (see handleNativeEvent).
 */

const SHADOWED_PROPS = [
  'src', 'currentSrc', 'currentTime', 'duration', 'paused', 'ended', 'seeking', 'readyState', 'networkState',
  'playbackRate', 'defaultPlaybackRate', 'volume', 'muted', 'loop', 'error', 'videoWidth', 'videoHeight',
  'buffered', 'seekable', 'played', 'webkitAudioDecodedByteCount', 'webkitVideoDecodedByteCount',
];
const SHADOWED_METHODS = ['play', 'pause', 'load'];

function emptyRanges() {
  return { length: 0, start: () => 0, end: () => 0 };
}

function singleRange(end) {
  const e = Number.isFinite(end) && end > 0 ? end : 0;
  return { length: e > 0 ? 1 : 0, start: () => 0, end: () => e };
}

/**
 * @param {HTMLMediaElement} mediaEl
 * @param {object} native
 * @param {{onNativeError?:(detail:object)=>void, onTracks?:(tracks:object)=>void, onCue?:(cue:object)=>void,
 *          eventFactory?:(type:string)=>Event}} [opts]
 */
export function installNativeMediaShim(mediaEl, native, opts = {}) {
  const makeEvent = opts.eventFactory || ((type) => new Event(type));
  const state = {
    uri: '',
    currentTime: 0,
    duration: NaN,
    paused: true,
    ended: false,
    seeking: false,
    readyState: 0,
    networkState: 0,
    rate: 1,
    volume: 1,
    muted: false,
    loop: false,
    error: null,
    videoWidth: 0,
    videoHeight: 0,
    playedSeconds: 0,
    lastPos: null,
  };
  let installed = true;
  let unsubscribe = null;

  const fire = (type) => {
    try {
      mediaEl.dispatchEvent(makeEvent(type));
    } catch (err) {
      if (typeof opts.onListenerError === 'function') opts.onListenerError(type, err);
    }
  };

  const define = (prop, descriptor) => {
    Object.defineProperty(mediaEl, prop, { configurable: true, enumerable: false, ...descriptor });
  };

  const releaseNativeAndRevert = (assign) => {
    controller.uninstall();
    try {
      native.release();
    } catch (err) {
      if (typeof opts.onListenerError === 'function') opts.onListenerError('release', err);
    }
    opts.onRevert?.();
    assign();
  };

  define('src', {
    get: () => state.uri,
    // Somebody set a normal URL while native is active (blob retry, casting...): hand the element back.
    set: (value) => releaseNativeAndRevert(() => { mediaEl.src = value; }),
  });
  define('currentSrc', { get: () => state.uri });
  define('currentTime', {
    get: () => state.currentTime,
    set: (value) => {
      const t = Number(value);
      if (!Number.isFinite(t) || t < 0) return;
      const max = Number.isFinite(state.duration) && state.duration > 0 ? state.duration : t;
      state.currentTime = Math.min(t, max);
      state.ended = false;
      state.seeking = true;
      fire('seeking');
      native.seek(state.currentTime);
    },
  });
  define('duration', { get: () => state.duration });
  define('paused', { get: () => state.paused });
  define('ended', { get: () => state.ended });
  define('seeking', { get: () => state.seeking });
  define('readyState', { get: () => state.readyState });
  define('networkState', { get: () => state.networkState });
  define('playbackRate', {
    get: () => state.rate,
    set: (value) => {
      const r = Number(value);
      if (!Number.isFinite(r) || r <= 0) return;
      state.rate = r;
      native.setRate(r);
      fire('ratechange');
    },
  });
  define('defaultPlaybackRate', { get: () => 1, set: () => {} });
  define('volume', {
    get: () => state.volume,
    set: (value) => {
      const v = Math.min(1, Math.max(0, Number(value)));
      if (!Number.isFinite(v)) return;
      state.volume = v;
      native.setVolume(v);
      fire('volumechange');
    },
  });
  define('muted', {
    get: () => state.muted,
    set: (value) => {
      state.muted = Boolean(value);
      native.setMuted(state.muted);
      fire('volumechange');
    },
  });
  define('loop', {
    get: () => state.loop,
    set: (value) => {
      state.loop = Boolean(value);
      native.setLoop(state.loop);
    },
  });
  define('error', { get: () => state.error });
  define('videoWidth', { get: () => state.videoWidth });
  define('videoHeight', { get: () => state.videoHeight });
  define('buffered', { get: () => singleRange(state.duration) });
  define('seekable', { get: () => singleRange(state.duration) });
  define('played', { get: () => singleRange(state.playedSeconds) });
  // No audio bytes are decoded by the element while native plays: never let the silent-audio watchdog fire.
  define('webkitAudioDecodedByteCount', { get: () => undefined });
  define('webkitVideoDecodedByteCount', { get: () => undefined });

  define('play', {
    value: () => {
      if (state.ended) {
        state.currentTime = 0;
        state.ended = false;
      }
      const wasPaused = state.paused;
      state.paused = false;
      native.play();
      if (wasPaused) fire('play');
      return Promise.resolve();
    },
  });
  define('pause', {
    value: () => {
      if (state.paused) return;
      state.paused = true;
      native.pause();
      fire('pause');
    },
  });
  // The engine decides what to load (it needs the MediaRef, not a URL): a bare load() is a no-op.
  define('load', { value: () => {} });

  const handleNativeEvent = (evt) => {
    if (!installed || !evt || typeof evt !== 'object') return;
    switch (evt.type) {
      case 'ready': {
        state.duration = Number.isFinite(evt.duration) && evt.duration > 0 ? evt.duration : NaN;
        state.videoWidth = Math.max(0, Math.round(Number(evt.videoWidth) || 0));
        state.videoHeight = Math.max(0, Math.round(Number(evt.videoHeight) || 0));
        state.readyState = 4;
        state.networkState = 1;
        state.error = null;
        fire('loadedmetadata');
        fire('durationchange');
        fire('canplay');
        break;
      }
      case 'position': {
        const pos = Number(evt.position);
        if (!Number.isFinite(pos)) break;
        if (Number.isFinite(evt.duration) && evt.duration > 0 && evt.duration !== state.duration) {
          state.duration = evt.duration;
          fire('durationchange');
        }
        if (!state.paused && state.lastPos !== null && pos >= state.lastPos) {
          state.playedSeconds += Math.min(pos - state.lastPos, 2);
        }
        state.lastPos = pos;
        if (!state.seeking) state.currentTime = pos;
        fire('timeupdate');
        break;
      }
      case 'state': {
        // evt.playing mirrors ExoPlayer's playWhenReady && READY; evt.buffering mirrors STATE_BUFFERING
        if (evt.buffering) fire('waiting');
        if (evt.playing && !state.paused) fire('playing');
        if (evt.playing === false && evt.userPaused === true && !state.paused) {
          state.paused = true;
          fire('pause');
        }
        if (evt.playing === true && state.paused) {
          // Started from outside the page (notification / headset button): mirror it.
          state.paused = false;
          fire('play');
          fire('playing');
        }
        break;
      }
      case 'seeked': {
        state.seeking = false;
        if (Number.isFinite(evt.position)) state.currentTime = evt.position;
        state.lastPos = state.currentTime;
        fire('seeked');
        fire('timeupdate');
        break;
      }
      case 'ended': {
        state.ended = true;
        state.paused = true;
        if (Number.isFinite(state.duration)) state.currentTime = state.duration;
        fire('timeupdate');
        fire('pause');
        fire('ended');
        break;
      }
      case 'error': {
        state.error = { code: 4, message: String(evt.message || 'Native playback error'), detail: evt };
        state.paused = true;
        if (typeof opts.onNativeError === 'function') opts.onNativeError(evt);
        fire('error');
        break;
      }
      case 'videosize': {
        state.videoWidth = Math.max(0, Math.round(Number(evt.videoWidth) || 0));
        state.videoHeight = Math.max(0, Math.round(Number(evt.videoHeight) || 0));
        fire('resize');
        break;
      }
      case 'tracks': {
        if (typeof opts.onTracks === 'function') opts.onTracks(evt);
        break;
      }
      case 'cue': {
        if (typeof opts.onCue === 'function') opts.onCue(evt);
        break;
      }
      default:
        break;
    }
  };

  const controller = {
    state,
    /** Remember what the shim is playing (used by src/currentSrc getters). */
    setSource(uri) {
      state.uri = String(uri || '');
      state.currentTime = 0;
      state.duration = NaN;
      state.ended = false;
      state.paused = true;
      state.seeking = false;
      state.readyState = 0;
      state.error = null;
      state.playedSeconds = 0;
      state.lastPos = null;
    },
    handleNativeEvent,
    uninstall() {
      if (!installed) return;
      installed = false;
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
      for (const prop of SHADOWED_PROPS) delete mediaEl[prop];
      for (const method of SHADOWED_METHODS) delete mediaEl[method];
    },
    isInstalled: () => installed,
  };

  if (typeof native.onEvent === 'function') unsubscribe = native.onEvent(handleNativeEvent);
  return controller;
}

export const NATIVE_SHIM_PROPS = Object.freeze([...SHADOWED_PROPS]);
export const NATIVE_SHIM_METHODS = Object.freeze([...SHADOWED_METHODS]);
export { emptyRanges };
