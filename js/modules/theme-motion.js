import { SCENES } from './theme-scenes.js';
/**
 * Theme worlds — one real, moving scene per theme.
 *
 * Each world is a small piece of art (sky, horizon, objects, weather) built from
 * DOM + inline SVG, layered behind the whole app. Nothing is downloaded: every
 * shape is CSS or SVG, so it works offline on Windows and Android alike.
 *
 * The controller keeps the same public shape it had before:
 *   createThemeMotionController(root) -> { setTheme, setEnabled, setPlaying, destroy }
 * plus THEME_MOTION_IDS / MOTION_STORAGE_KEY / sanitizeThemeMotion.
 */

export const MOTION_STORAGE_KEY = 'aaz_theme_motion_v1';

/** Per-world particle weather. `shape` picks the CSS-drawn particle. */
const WEATHER = Object.freeze({
  foliage: { shape: 'leaf', count: 14, className: 'is-foliage' },
  minecraft: { shape: 'pixel', count: 16, className: 'is-voxel' },
  lego: { shape: 'stud', count: 12, className: 'is-brick' },
  mario: { shape: 'spark', count: 14, className: 'is-arcade' },
  retro95: { shape: 'pixel', count: 12, className: 'is-retro' },
  terminal: { shape: 'glyph', count: 0, className: 'is-terminal' },
  cyber: { shape: 'spark', count: 18, className: 'is-cyber' },
  hifi: { shape: 'dust', count: 18, className: 'is-hifi' },
  glass: { shape: 'shard', count: 14, className: 'is-glass' },
  editorial: { shape: 'dust', count: 20, className: 'is-editorial' },
  clay: { shape: 'blob', count: 10, className: 'is-clay' },
  winter: { shape: 'snow', count: 40, className: 'is-winter' },
  spring: { shape: 'petal', count: 26, className: 'is-spring' },
  summer: { shape: 'spark', count: 16, className: 'is-summer' },
  autumn: { shape: 'leaf', count: 24, className: 'is-autumn' },
  roblox: { shape: 'stud', count: 14, className: 'is-block-party' },
  egyptian: { shape: 'dust', count: 20, className: 'is-ancient-egypt' },
});

export const THEME_MOTION_IDS = Object.freeze(Object.keys(WEATHER));

const PALM_SVG = `<svg viewBox="0 0 340 420" preserveAspectRatio="xMinYMax meet">
  <path class="palm-trunk" d="M150 420 C138 330 140 270 158 210 C168 176 176 152 184 128" />
  <g class="palm-fronds">
    <path d="M184 128 C150 92 96 84 44 104 C86 74 146 74 190 112 Z" />
    <path d="M184 128 C206 84 258 58 312 62 C266 44 200 68 176 120 Z" />
    <path d="M184 128 C158 108 122 118 92 150 C120 112 164 100 190 120 Z" />
    <path d="M184 128 C214 112 258 124 286 158 C252 126 210 116 180 126 Z" />
    <path d="M184 128 C186 86 196 52 214 26 C196 66 190 100 188 126 Z" />
  </g>
  <circle class="palm-coco" cx="168" cy="140" r="9" />
  <circle class="palm-coco" cx="196" cy="146" r="8" />
</svg>`;

const BRANCH_SVG = `<svg viewBox="0 0 420 260" preserveAspectRatio="xMaxYMin meet">
  <path class="branch-limb" d="M420 18 C330 34 250 70 190 132 C160 162 130 186 96 202" />
  <path class="branch-limb thin" d="M300 52 C296 96 268 128 232 148" />
  <path class="branch-limb thin" d="M240 92 C206 92 176 104 152 128" />
  <g class="branch-blooms">
    <circle cx="300" cy="52" r="13" /><circle cx="232" cy="150" r="11" />
    <circle cx="196" cy="128" r="10" /><circle cx="150" cy="126" r="12" />
    <circle cx="96" cy="202" r="9" /><circle cx="262" cy="96" r="8" />
  </g>
</svg>`;

const CURSOR_SVG = `<svg viewBox="0 0 26 26"><path d="M3 2 L3 20.5 L8.6 15.6 L12.1 23.2 L15.6 21.7 L12.1 14.2 L19.4 14.2 Z" /></svg>`;


/** Themes that have a hand-built scene (must match the catalog). */
export const THEME_WORLDS = Object.freeze(Object.keys(SCENES));

export function sanitizeThemeMotion(value) {
  return !(value === false || value === 0 || value === 'off' || value === 'false');
}

const NOOP = { setTheme() {}, setEnabled() {}, setPlaying() {}, destroy() {} };

export function createThemeMotionController(root = typeof document !== 'undefined' ? document.documentElement : null, options = {}) {
  if (!root || typeof document === 'undefined' || typeof window === 'undefined' || !document.body) return NOOP;

  // The world lives inside the media stage: that is the surface the user looks at
  // while audio plays, and it keeps video playback clean without extra rules.
  const mount = options.mount && options.mount.isConnected ? options.mount : document.body;
  const host = document.createElement('div');
  host.className = 'theme-world';
  host.setAttribute('aria-hidden', 'true');
  host.innerHTML = '<div class="theme-world__art"></div><div class="theme-world__fx"></div><div class="theme-world__grid"></div><div class="theme-world__vignette"></div>';
  mount.insertBefore(host, mount.firstChild);

  const art = host.querySelector('.theme-world__art');
  const fx = host.querySelector('.theme-world__fx');

  const reduceQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia?.('(hover: hover) and (pointer: fine)');
  let skin = 'foliage';
  let enabled = true;
  let reduced = Boolean(reduceQuery?.matches);
  let finePointer = Boolean(finePointerQuery?.matches);
  let visible = !document.hidden;
  let playing = false;
  let renderedSkin = '';

  function buildWeather(world) {
    const weather = WEATHER[world] || WEATHER.foliage;
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < weather.count; index += 1) {
      const particle = document.createElement('i');
      particle.className = `w-particle is-${weather.shape}`;
      particle.style.left = `${(index * 41 + 9) % 98}%`;
      particle.style.setProperty('--p-size', `${6 + ((index * 7) % 13)}px`);
      particle.style.setProperty('--p-duration', `${11 + ((index * 13) % 19)}s`);
      particle.style.setProperty('--p-delay', `-${(index * 17) % 28}s`);
      particle.style.setProperty('--p-drift', `${((index * 23) % 160) - 80}px`);
      particle.style.setProperty('--p-spin', `${((index * 37) % 720) - 360}deg`);
      fragment.appendChild(particle);
    }
    fx.replaceChildren(fragment);
  }

  function render() {
    // The world is the theme's identity, so it stays on screen even with Motion
    // off or reduced motion; those only freeze it (css/world-line.css pauses the
    // strokes through .is-static) and drop the particles.
    const active = enabled && !reduced;
    const world = WEATHER[skin] ? skin : 'foliage';
    root.dataset.motion = active ? 'on' : 'off';
    root.dataset.world = world;
    root.classList.toggle('theme-custom-cursor', active && finePointer);
    host.dataset.world = world;
    host.classList.toggle('is-static', !active);
    host.classList.toggle('is-playing', playing);
    host.classList.toggle('is-paused', !playing);
    fx.hidden = !active;
    if (renderedSkin !== world) {
      art.innerHTML = SCENES[world] || SCENES.foliage;
      buildWeather(world);
      renderedSkin = world;
    }
  }

  function onVisibilityChange() {
    visible = !document.hidden;
    host.classList.toggle('is-hidden', !visible);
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

  document.addEventListener('visibilitychange', onVisibilityChange);
  reduceQuery?.addEventListener?.('change', onReduceChange);
  finePointerQuery?.addEventListener?.('change', onPointerCapabilityChange);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  render();

  return {
    setTheme(value) {
      skin = typeof value === 'string' && WEATHER[value] ? value : 'foliage';
      render();
    },
    setEnabled(value) {
      enabled = sanitizeThemeMotion(value);
      render();
    },
    setPlaying(value) {
      playing = Boolean(value);
      host.classList.toggle('is-playing', playing);
      host.classList.toggle('is-paused', !playing);
    },
    destroy() {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reduceQuery?.removeEventListener?.('change', onReduceChange);
      finePointerQuery?.removeEventListener?.('change', onPointerCapabilityChange);
      window.removeEventListener('pointermove', onPointerMove);
      root.classList.remove('theme-custom-cursor');
      delete root.dataset.motion;
      delete root.dataset.world;
      host.remove();
    },
  };
}
