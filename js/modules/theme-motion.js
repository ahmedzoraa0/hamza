import { worlds } from '../player/worlds.js';

export const MOTION_STORAGE_KEY = 'hamza_theme_motion_v1';
export const THEME_MOTION_IDS = Object.freeze(worlds.map(theme => theme.id));
export const THEME_WORLDS = THEME_MOTION_IDS;

export function sanitizeThemeMotion(value) {
  return !(value === false || value === 0 || value === 'off' || value === 'false');
}

const NOOP = { setTheme() {}, setEnabled() {}, setPlaying() {}, destroy() {} };

export function createThemeMotionController(root = typeof document !== 'undefined' ? document.documentElement : null, options = {}) {
  if (!root || typeof document === 'undefined' || typeof window === 'undefined' || !document.body) return NOOP;

  // The world lives inside the media stage: that is the surface the user looks at
  // while audio plays, and it keeps video playback clean without extra rules.
  const mount = options.mount && options.mount.isConnected ? options.mount : document.body;
  const reduceQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia?.('(hover: hover) and (pointer: fine)');
  let skin = 'foliage';
  let enabled = true;
  let reduced = Boolean(reduceQuery?.matches);
  let finePointer = Boolean(finePointerQuery?.matches);

  function render() {
    root.dataset.motion = enabled && !reduced ? 'on' : 'off';
    root.dataset.world = skin;
    root.classList.toggle('theme-custom-cursor', enabled && !reduced && finePointer);
  }

  function onReduceChange(event) {
    reduced = Boolean(event.matches);
    render();
  }
  function onPointerCapabilityChange(event) {
    finePointer = Boolean(event.matches);
    render();
  }
  function onPointerMove(event) {
    if (!enabled || reduced) return;
    const x = Math.min(window.innerWidth, Math.max(0, event.clientX));
    const y = Math.min(window.innerHeight, Math.max(0, event.clientY));
    // The line-art highlight follows the pointer (or a finger drag) over the stage,
    // so it works on phones as well as with a mouse.
    const host = mount || root;
    const rect = host.getBoundingClientRect?.();
    if (rect && rect.width > 0 && rect.height > 0) {
      const sx = ((x - rect.left) / rect.width) * 100;
      const sy = ((y - rect.top) / rect.height) * 100;
      root.style.setProperty('--stage-x', `${Math.max(-10, Math.min(110, sx)).toFixed(2)}%`);
      root.style.setProperty('--stage-y', `${Math.max(-10, Math.min(110, sy)).toFixed(2)}%`);
    }
    if (!finePointer) return;
    root.style.setProperty('--pointer-x', `${(x / Math.max(1, window.innerWidth)) * 100}%`);
    root.style.setProperty('--pointer-y', `${(y / Math.max(1, window.innerHeight)) * 100}%`);
  }

  reduceQuery?.addEventListener?.('change', onReduceChange);
  finePointerQuery?.addEventListener?.('change', onPointerCapabilityChange);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  render();

  return {
    setTheme(value) {
      skin = typeof value === 'string' && THEME_MOTION_IDS.includes(value) ? value : 'foliage';
      render();
    },
    setEnabled(value) {
      enabled = sanitizeThemeMotion(value);
      render();
    },
    setPlaying(value) {
      root.dataset.playing = value ? "true" : "false";
    },
    destroy() {
      reduceQuery?.removeEventListener?.('change', onReduceChange);
      finePointerQuery?.removeEventListener?.('change', onPointerCapabilityChange);
      window.removeEventListener('pointermove', onPointerMove);
      root.classList.remove('theme-custom-cursor');
      delete root.dataset.motion;
      delete root.dataset.world;
      for (const prop of ['--stage-x','--stage-y','--pointer-x','--pointer-y']) root.style.removeProperty(prop);
      delete root.dataset.playing;
    },
  };
}
