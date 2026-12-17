/**
 * Media engine orchestrator.
 *
 * Owns the decision "HTML element or native Media3 player?" for the current track, installs/removes the
 * native shim on the media element, and implements the runtime fallbacks:
 *   - element error (or WebView refuses the file)  -> retry on native
 *   - element plays but decodes no audio (AC3/DTS)  -> retry on native
 *   - native error                                  -> report the exact codec/container (never loops back)
 *
 * Everything here is DOM-light and unit-tested with fakes (tests/run-tests.cjs).
 */

import { chooseEngine, detectSilentAudio, sanitizeEnginePref, ENGINE_PREF_KEY, describeNativeError } from './format-support.js';
import { installNativeMediaShim } from './native-media-shim.js';

/**
 * @param {object} deps
 * @param {HTMLMediaElement} deps.mediaEl
 * @param {object|null} deps.nativeBridge   `bridge.native` from desktop-bridge.js (null when unavailable)
 * @param {() => string} [deps.getLang]
 * @param {(msg:string, isError?:boolean) => void} [deps.notify]
 * @param {(scope:string, err:unknown) => void} [deps.log]
 * @param {(tracks:object) => void} [deps.onTracks]
 * @param {(cue:object) => void} [deps.onCue]
 * @param {(engine:'element'|'native') => void} [deps.onEngineChange]
 * @param {Storage|null} [deps.storage]
 */
export function createMediaEngine(deps) {
  const { mediaEl, nativeBridge } = deps;
  const log = deps.log || (() => {});
  const notify = deps.notify || (() => {});
  const getLang = deps.getLang || (() => 'en');
  const storage = deps.storage === undefined ? (typeof localStorage !== 'undefined' ? localStorage : null) : deps.storage;

  let shim = null;
  let engine = 'element';
  let currentKey = '';
  const failedNativeKeys = new Set();
  const triedNativeFallbackKeys = new Set();

  const readPref = () => {
    try {
      return sanitizeEnginePref(storage ? storage.getItem(ENGINE_PREF_KEY) : null);
    } catch (err) {
      log('engine.readPref', err);
      return 'auto';
    }
  };

  const nativeAvailable = () => Boolean(nativeBridge && nativeBridge.available && nativeBridge.available());

  const setEngine = (next) => {
    if (engine === next) return;
    engine = next;
    if (typeof deps.onEngineChange === 'function') deps.onEngineChange(engine);
  };

  /** Returns the engine to start with for a track description {key, fileName, uri}. */
  function chooseFor(track) {
    return chooseEngine(
      { fileName: track && track.fileName, hasNativeUri: Boolean(track && track.uri) },
      { nativeAvailable: nativeAvailable(), pref: readPref(), failedNativeKeys, key: track && track.key }
    );
  }

  function useElement() {
    if (shim) {
      shim.uninstall();
      shim = null;
      try {
        if (nativeBridge) nativeBridge.release();
      } catch (err) {
        log('engine.releaseNative', err);
      }
    }
    setEngine('element');
  }

  /**
   * Switches to the native player for this track and starts loading it.
   * @param {{key:string, fileName:string, uri:string, mime?:string}} track
   * @param {{startTime?:number, autoPlay?:boolean}} [options]
   * @returns {Promise<boolean>} false when native could not take the track (element stays/gets restored)
   */
  async function useNative(track, options = {}) {
    if (!nativeAvailable() || !track || !track.uri) return false;
    if (!shim) {
      // Quiet the element first so nothing keeps playing through the WebView
      try {
        mediaEl.pause();
        mediaEl.removeAttribute('src');
        mediaEl.load();
      } catch (err) {
        log('engine.quietElement', err);
      }
      shim = installNativeMediaShim(mediaEl, nativeBridge, {
        onRevert: () => { shim = null; currentKey = ''; setEngine('element'); },
        onNativeError: (detail) => handleNativeError(detail, track),
        onTracks: deps.onTracks,
        onCue: deps.onCue,
        onListenerError: (scope, err) => log(`engine.shim.${scope}`, err),
      });
    }
    currentKey = track.key || '';
    shim.setSource(track.uri);
    setEngine('native');
    let ok = false;
    try {
      ok = Boolean(
        await nativeBridge.load({
          uri: track.uri,
          name: track.fileName || '',
          mime: track.mime || '',
          startMs: Math.max(0, Math.round((options.startTime || 0) * 1000)),
          autoPlay: options.autoPlay === true,
        })
      );
    } catch (err) {
      log('engine.nativeLoad', err);
    }
    if (!ok) {
      failedNativeKeys.add(currentKey);
      useElement();
    } else if (options.autoPlay) {
      shim.state.paused = false;
    }
    return ok;
  }

  function handleNativeError(detail, track) {
    failedNativeKeys.add(currentKey);
    notify(describeNativeError(detail, (track && track.fileName) || '', getLang()), true);
  }

  /**
   * The element failed to play `track` (error event). Try native once.
   * @returns {Promise<boolean>} true if the native engine took over (caller must not show an error)
   */
  async function fallbackAfterElementFailure(track, options = {}) {
    if (engine === 'native' || !track || !track.uri || !nativeAvailable()) return false;
    if (readPref() === 'element') return false;
    if (triedNativeFallbackKeys.has(track.key)) return false;
    triedNativeFallbackKeys.add(track.key);
    const resumeAt = Number.isFinite(mediaEl.currentTime) ? mediaEl.currentTime : 0;
    return useNative(track, { startTime: options.startTime ?? resumeAt, autoPlay: options.autoPlay !== false });
  }

  /**
   * Called periodically while the element engine plays. Switches to native when audio is silently undecodable.
   * @returns {Promise<boolean>}
   */
  async function checkSilentAudio(track, playedSeconds) {
    if (engine !== 'element' || !track || !track.uri || !nativeAvailable()) return false;
    if (readPref() === 'element' || triedNativeFallbackKeys.has(track.key)) return false;
    const sample = {
      decodedBytes: mediaEl.webkitAudioDecodedByteCount,
      paused: mediaEl.paused,
      muted: mediaEl.muted,
      volume: mediaEl.volume,
      playedSeconds,
    };
    if (!detectSilentAudio(sample)) return false;
    return fallbackAfterElementFailure(track, { startTime: mediaEl.currentTime, autoPlay: true });
  }

  return {
    chooseFor,
    useElement,
    useNative,
    fallbackAfterElementFailure,
    checkSilentAudio,
    isNative: () => engine === 'native',
    getEngine: () => engine,
    isNativeAvailable: nativeAvailable,
    getShim: () => shim,
    /** Clears per-track memory (call when the queue is replaced). */
    resetMemory() {
      failedNativeKeys.clear();
      triedNativeFallbackKeys.clear();
    },
    destroy() {
      useElement();
    },
  };
}
