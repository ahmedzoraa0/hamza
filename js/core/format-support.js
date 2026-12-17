/**
 * Format & engine support tables (pure, no DOM).
 *
 * Hamza has two playback engines:
 *   - "element": the HTML audio/video element (WebView2 on Windows, Android System WebView on Android).
 *   - "native":  Media3/ExoPlayer on Android (js/core/media-engine.js talks to it through the bridge).
 *
 * The tables below are our best knowledge of what each engine can demux/decode. They are used to
 * (1) choose the engine up-front, (2) pick a sensible fallback when the element fails, and
 * (3) name the codec/container in error messages. They are hints, not guarantees: the real decision
 * is confirmed at runtime (element error, silent-audio watchdog, native error with codec details).
 *
 * Support levels: 'yes' | 'maybe' | 'no'.
 */

import { getExtension } from '../utils/file-utils.js';

/** Extensions Chromium plays natively in the media element (container + the usual codecs). */
const WEB_YES = [
  'mp3', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'wav', 'flac', 'weba', 'webm', 'mp4', 'm4v', 'mov', 'ogv', 'm4b', 'm4r',
];

/** Containers Chromium can open, but the *codecs inside* are often unsupported (silent audio / black video). */
const WEB_MAYBE = ['mkv', 'mka', '3gp', '3g2', 'mp2', 'mpga', 'spx'];

/** Containers/codecs Chromium's media element does not handle at all. */
const WEB_NO = [
  'ac3', 'eac3', 'ec3', 'dts', 'dtshd', 'wma', 'wmv', 'asf', 'ape', 'wv', 'tta', 'amr', 'awb', 'mid', 'midi', 'avi', 'flv',
  'f4v', 'mpg', 'mpeg', 'mpe', 'vob', 'ts', 'mts', 'm2ts', 'divx', 'ogm', 'caf', 'aiff', 'aif',
];

/** Media3/ExoPlayer extractors exist for these containers (audio decoders from the FFmpeg extension cover the codecs). */
const MEDIA3_YES = [
  'mp3', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'wav', 'flac', 'weba', 'webm', 'mp4', 'm4v', 'mov', 'm4b', 'm4r', 'mkv', 'mka',
  '3gp', '3g2', 'mp2', 'mpga', 'ac3', 'eac3', 'ec3', 'amr', 'awb', 'flv', 'f4v', 'mpg', 'mpeg', 'mpe', 'vob', 'ts', 'mts',
  'm2ts', 'ogv', 'mid', 'midi',
];

/** Extractor availability depends on the Media3 version (AVI) or on raw-stream demuxers (DTS): verify on a device. */
const MEDIA3_MAYBE = ['avi', 'dts', 'dtshd', 'divx', 'ogm', 'spx', 'caf', 'aiff', 'aif'];

/** No Media3 extractor at all (ASF / Monkey's Audio / WavPack / TTA): these need an FFmpeg/mpv *demuxer* engine. */
const MEDIA3_NO = ['wma', 'wmv', 'asf', 'ape', 'wv', 'tta'];

function toSet(list) {
  return Object.freeze(new Set(list));
}

export const WEB_SUPPORT = Object.freeze({
  yes: toSet(WEB_YES),
  maybe: toSet(WEB_MAYBE),
  no: toSet(WEB_NO),
});

export const MEDIA3_SUPPORT = Object.freeze({
  yes: toSet(MEDIA3_YES),
  maybe: toSet(MEDIA3_MAYBE),
  no: toSet(MEDIA3_NO),
});

function level(table, ext) {
  if (table.yes.has(ext)) return 'yes';
  if (table.maybe.has(ext)) return 'maybe';
  if (table.no.has(ext)) return 'no';
  return 'maybe'; // unknown extension: let the runtime decide
}

/** @returns {{ext:string, web:'yes'|'maybe'|'no', media3:'yes'|'maybe'|'no'}} */
export function getEngineSupport(fileName) {
  const ext = getExtension(fileName);
  return { ext, web: level(WEB_SUPPORT, ext), media3: level(MEDIA3_SUPPORT, ext) };
}

/** Extensions that no engine we ship can play: they need an FFmpeg/mpv demuxer engine (documented, not silently failing). */
export function isUnsupportedEverywhere(fileName) {
  const s = getEngineSupport(fileName);
  return s.web === 'no' && s.media3 === 'no';
}

export const ENGINE_PREF_KEY = 'hamza_engine_pref';
export const ENGINE_PREFS = Object.freeze(['auto', 'native', 'element']);

export function sanitizeEnginePref(value) {
  return ENGINE_PREFS.includes(value) ? value : 'auto';
}

/**
 * Chooses the engine for a track *before* playback starts.
 *
 * - No native engine available            -> element.
 * - Preference "element"                  -> element.
 * - Preference "native"                   -> native (when the container is not hopeless for Media3).
 * - "auto": native only when the element cannot play the container and Media3 can.
 *   Everything else starts on the element (keeps EQ / visualizer / WebAudio features) and falls back at runtime.
 *
 * @param {{fileName:string, hasNativeUri?:boolean}} track
 * @param {{nativeAvailable:boolean, pref?:string, failedNativeKeys?:Set<string>, key?:string}} ctx
 * @returns {'element'|'native'}
 */
export function chooseEngine(track, ctx) {
  const nativeAvailable = Boolean(ctx && ctx.nativeAvailable);
  if (!nativeAvailable || !track || track.hasNativeUri === false) return 'element';
  const pref = sanitizeEnginePref(ctx.pref);
  if (pref === 'element') return 'element';
  const support = getEngineSupport(track.fileName);
  if (ctx.failedNativeKeys && ctx.key && ctx.failedNativeKeys.has(ctx.key)) return 'element';
  if (support.media3 === 'no') return 'element';
  if (pref === 'native') return 'native';
  return support.web === 'no' ? 'native' : 'element';
}

/**
 * Silent-audio detector for the element engine. Chromium keeps playing a video whose audio codec it
 * cannot decode (AC3/DTS inside MKV/MP4...) without raising an error; the only tell-tale is that no audio
 * bytes are ever decoded while the clock advances.
 */
export function detectSilentAudio(sample) {
  const s = sample || {};
  if (!Number.isFinite(s.decodedBytes)) return false; // property missing (not Chromium) -> cannot tell
  if (s.decodedBytes > 0) return false;
  if (s.paused || s.muted || !(s.volume > 0)) return false;
  if (!(s.playedSeconds >= 1.2)) return false; // give the decoder a moment
  return true;
}

const MIME_LABELS = Object.freeze({
  'audio/ac3': 'Dolby Digital (AC-3)',
  'audio/eac3': 'Dolby Digital Plus (E-AC-3)',
  'audio/eac3-joc': 'Dolby Digital Plus (Atmos)',
  'audio/true-hd': 'Dolby TrueHD',
  'audio/vnd.dts': 'DTS',
  'audio/vnd.dts.hd': 'DTS-HD',
  'audio/vnd.dts.hd;profile=lbr': 'DTS Express',
  'audio/mpeg': 'MP3',
  'audio/mp4a-latm': 'AAC',
  'audio/flac': 'FLAC',
  'audio/alac': 'ALAC',
  'audio/opus': 'Opus',
  'audio/vorbis': 'Vorbis',
  'audio/amr': 'AMR-NB',
  'audio/amr-wb': 'AMR-WB',
  'audio/x-ms-wma': 'WMA',
  'audio/x-ape': "Monkey's Audio (APE)",
  'video/avc': 'H.264 (AVC)',
  'video/hevc': 'H.265 (HEVC)',
  'video/x-vnd.on2.vp8': 'VP8',
  'video/x-vnd.on2.vp9': 'VP9',
  'video/av01': 'AV1',
  'video/mp4v-es': 'MPEG-4 Part 2',
  'video/mpeg2': 'MPEG-2',
  'video/mpeg': 'MPEG-1',
  'video/3gpp': 'H.263',
  'video/wvc1': 'VC-1',
  'video/x-ms-wmv': 'WMV',
  'video/dolby-vision': 'Dolby Vision',
});

/** Human-readable codec name for an Android/MIME codec string (falls back to the raw string). */
export function codecLabel(mime) {
  const raw = String(mime || '').trim().toLowerCase();
  if (!raw) return '';
  return MIME_LABELS[raw] || MIME_LABELS[raw.split(';')[0]] || String(mime).trim();
}

/**
 * Builds a precise, user-facing message for a native playback failure.
 * @param {{kind?:string, codec?:string, container?:string, message?:string}} detail
 * @param {string} name
 * @param {'ar'|'en'} lang
 */
export function describeNativeError(detail, name = '', lang = 'en') {
  const d = detail || {};
  const codec = codecLabel(d.codec);
  const container = String(d.container || '').trim();
  const file = name ? `"${name}"` : '';
  const ar = lang === 'ar';
  if (d.kind === 'no-decoder' && codec) {
    return ar
      ? `تعذّر تشغيل ${file}: جهازك لا يملك مفكّك ترميز ${codec}.`
      : `Can't play ${file}: this device has no decoder for ${codec}.`;
  }
  if (d.kind === 'unsupported-container') {
    const c = container || 'this container';
    return ar
      ? `تعذّر تشغيل ${file}: صيغة الحاوية (${c}) غير مدعومة.`
      : `Can't play ${file}: the container format (${c}) is not supported.`;
  }
  if (d.kind === 'io') {
    return ar ? `تعذّرت قراءة الملف ${file}.` : `Couldn't read ${file}.`;
  }
  const extra = d.message ? ` (${String(d.message).slice(0, 120)})` : '';
  return ar ? `تعذّر تشغيل ${file}${extra}.` : `Playback failed for ${file}${extra}.`;
}
