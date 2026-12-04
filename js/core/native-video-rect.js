/**
 * Geometry for the native video surface (pure functions).
 *
 * The native SurfaceView stretches the decoded picture to its own bounds, so unlike the HTML <video>
 * (which letterboxes with object-fit) the web layer must hand it the *final picture rectangle*.
 * All numbers are CSS px relative to the WebView viewport.
 */

/**
 * @param {{x:number,y:number,w:number,h:number}} box   Bounding box of the (possibly zoomed/panned) video element.
 * @param {number} videoW  Intrinsic video width  (0 when unknown)
 * @param {number} videoH  Intrinsic video height (0 when unknown)
 * @param {string} objectFit  'contain' | 'cover' | 'fill' | other (treated as contain)
 */
export function computePictureRect(box, videoW, videoH, objectFit = 'contain') {
  const b = box || { x: 0, y: 0, w: 0, h: 0 };
  if (!(b.w > 0) || !(b.h > 0)) return { x: b.x || 0, y: b.y || 0, w: 0, h: 0 };
  if (objectFit === 'fill' || !(videoW > 0) || !(videoH > 0)) {
    return { x: b.x, y: b.y, w: b.w, h: b.h };
  }
  const scale = objectFit === 'cover' ? Math.max(b.w / videoW, b.h / videoH) : Math.min(b.w / videoW, b.h / videoH);
  const w = videoW * scale;
  const h = videoH * scale;
  return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h };
}

/** Intersection of two rectangles ({x,y,w,h}); zero-size when they do not overlap. */
export function intersectRects(a, b) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  if (x2 <= x1 || y2 <= y1) return { x: x1, y: y1, w: 0, h: 0 };
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/**
 * Final surface placement: the picture rectangle plus the visible clip (the video frame), so a zoomed picture
 * never paints outside its frame.
 */
export function computeSurfacePlacement({ mediaBox, frameBox, videoW, videoH, objectFit }) {
  const rect = computePictureRect(mediaBox, videoW, videoH, objectFit);
  const clip = intersectRects(rect, frameBox);
  return { rect, clip };
}
