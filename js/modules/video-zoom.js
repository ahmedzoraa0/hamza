/**
 * Touch video zoom helpers (pure). Only the video picture is zoomable on Android:
 * zoom is limited to 1x..4x and the picture can never be panned outside its frame.
 */

export const VIDEO_ZOOM_MIN = 1;
export const VIDEO_ZOOM_MAX = 4;
/** Below this zoom the picture snaps back to 1x (and the pan resets) so it never sticks at 1.02x. */
export const VIDEO_ZOOM_SNAP = 1.06;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function clampVideoZoom(value) {
  const z = Number(value);
  if (!Number.isFinite(z)) return VIDEO_ZOOM_MIN;
  return clamp(z, VIDEO_ZOOM_MIN, VIDEO_ZOOM_MAX);
}

/** Snaps near-1x zoom to exactly 1x. */
export function snapVideoZoom(value) {
  const z = clampVideoZoom(value);
  return z < VIDEO_ZOOM_SNAP ? 1 : Math.round(z * 100) / 100;
}

/** Keeps the zoomed picture covering its frame: |pan| <= (zoom-1)*frame/2 on each axis. */
export function clampVideoPan(panX, panY, zoom, frameWidth, frameHeight) {
  const z = clampVideoZoom(zoom);
  const maxX = Math.max(0, ((z - 1) * (Number(frameWidth) || 0)) / 2);
  const maxY = Math.max(0, ((z - 1) * (Number(frameHeight) || 0)) / 2);
  return {
    x: clamp(Number(panX) || 0, -maxX, maxX),
    y: clamp(Number(panY) || 0, -maxY, maxY),
  };
}

/** CSS transform for the zoomed stage; 'none' at 1x with no pan. */
export function videoTransformCss(zoom, panX, panY) {
  const z = Number(zoom) || 1;
  if (z === 1 && !panX && !panY) return 'none';
  return `translate(${Math.round(panX || 0)}px, ${Math.round(panY || 0)}px) scale(${z})`;
}

/** Human label for the reset chip, e.g. "1.8×". */
export function videoZoomLabel(zoom) {
  const z = Number(zoom) || 1;
  return `${(Math.round(z * 10) / 10).toString()}×`;
}
