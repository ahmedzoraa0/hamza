/**
 * Android touch-first rules.
 *
 * Hamza on Android must behave like a native media app, not like a web page or a desktop program:
 *  - the page itself can never be zoomed (only the video picture can, via the stage pinch gesture);
 *  - no desktop-style context menus on long-press (touch actions use bottom sheets instead);
 *  - no accidental text selection / callouts / image drags outside real text inputs;
 *  - no pull-to-refresh / overscroll glow dragging the whole UI around.
 *
 * Pure helpers are exported for tests; `applyAndroidRules` wires them to a document.
 */

export const ANDROID_VIEWPORT_CONTENT =
  'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';

const EDITABLE_SELECTOR =
  'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="file"]), textarea, [contenteditable="true"], [contenteditable=""]';

/** True when the element is somewhere the user really types text (native selection/menus allowed there). */
export function isEditableTarget(target) {
  return Boolean(target && typeof target.closest === 'function' && target.closest(EDITABLE_SELECTOR));
}

/** Long-press context menus are blocked everywhere except inside real text inputs. */
export function shouldBlockContextMenu(target) {
  return !isEditableTarget(target);
}

/** Native text selection is blocked everywhere except inside real text inputs. */
export function shouldBlockSelection(target) {
  return !isEditableTarget(target);
}

/**
 * Multi-touch outside the video picture would zoom the whole page on some WebViews.
 * `insideVideo` says whether the gesture started on the video stage (which handles its own pinch).
 */
export function shouldBlockMultiTouch(touchCount, insideVideo) {
  return touchCount > 1 && !insideVideo;
}

export function applyAndroidRules(doc = document, win = window) {
  const root = doc.documentElement;
  root.classList.add('is-android-rules');

  // 1. Lock page zoom at the viewport level
  let meta = doc.querySelector('meta[name="viewport"]');
  if (!meta) {
    meta = doc.createElement('meta');
    meta.setAttribute('name', 'viewport');
    (doc.head || root).appendChild(meta);
  }
  meta.setAttribute('content', ANDROID_VIEWPORT_CONTENT);

  const cleanups = [];
  const on = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    cleanups.push(() => target.removeEventListener(type, handler, options));
  };

  // 2. No desktop context menu on long-press (capture phase: desktop handlers never run)
  on(
    doc,
    'contextmenu',
    (e) => {
      if (!shouldBlockContextMenu(e.target)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true
  );

  // 3. No accidental text selection / drags outside inputs
  on(
    doc,
    'selectstart',
    (e) => {
      if (shouldBlockSelection(e.target)) e.preventDefault();
    },
    true
  );
  on(
    doc,
    'dragstart',
    (e) => {
      const t = e.target;
      if (t && t.closest && t.closest('img, a, svg')) e.preventDefault();
    },
    true
  );

  // 4. Page pinch-zoom: iOS-style gesture events and multi-touch outside the video picture
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((type) => {
    on(doc, type, (e) => e.preventDefault(), { passive: false });
  });
  on(
    doc,
    'touchmove',
    (e) => {
      const insideVideo = Boolean(e.target && e.target.closest && e.target.closest('#mediaStage, #videoFrame'));
      if (shouldBlockMultiTouch(e.touches ? e.touches.length : 0, insideVideo)) e.preventDefault();
    },
    { passive: false }
  );
  // External mouse / trackpad: Ctrl+wheel would zoom the page
  on(
    win,
    'wheel',
    (e) => {
      if (e.ctrlKey) e.preventDefault();
    },
    { passive: false }
  );

  return () => {
    cleanups.forEach((fn) => fn());
    root.classList.remove('is-android-rules');
  };
}
