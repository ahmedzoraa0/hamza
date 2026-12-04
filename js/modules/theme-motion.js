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

const SCENES = Object.freeze({
  foliage: `
    <div class="w-sky"></div>
    <div class="w-rays"></div>
    <div class="w-canopy"><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="w-hills"></div>
    <div class="w-ground"></div>`,

  minecraft: `
    <div class="w-sky"></div>
    <div class="w-pixel-sun"></div>
    <div class="w-clouds blocky"><i></i><i></i><i></i></div>
    <div class="w-mc-mountain"></div>
    <div class="w-mc-ground"></div>
    <div class="w-mc-blocks"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="w-torch"><i></i></div>`,

  lego: `
    <div class="w-sky"></div>
    <div class="w-lego-wall"></div>
    <div class="w-lego-drops"><i></i><i></i><i></i><i></i></div>
    <div class="w-lego-plate"></div>`,

  mario: `
    <div class="w-sky"></div>
    <div class="w-clouds pixel"><i></i><i></i><i></i></div>
    <div class="w-hills arcade"></div>
    <div class="w-pipe"></div>
    <div class="w-qblocks"><i>?</i><i>?</i><i>?</i></div>
    <div class="w-coins"><i></i><i></i><i></i></div>`,

  retro95: `
    <div class="w-95-desktop"></div>
    <div class="w-95-stars"></div>
    <div class="w-95-windows">
      <div class="w-95-win"><b>همزة</b><span></span><span></span><span></span></div>
      <div class="w-95-win alt"><b>Playlist</b><span></span><span></span></div>
    </div>
    <div class="w-95-cursor">${CURSOR_SVG}</div>`,

  terminal: `
    <div class="w-rain"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="w-scan"></div>
    <div class="w-prompt"><span>hamza@studio:~$</span><b></b></div>`,

  cyber: `
    <div class="w-cyber-horizon"></div>
    <div class="w-cyber-grid"></div>
    <div class="w-cyber-scan"></div>
    <div class="w-hexes"><i></i><i></i><i></i><i></i></div>`,

  hifi: `
    <div class="w-hifi-glow"></div>
    <div class="w-speakers"><i></i><i></i></div>
    <div class="w-vinyl"><b></b></div>
    <div class="w-vu"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>`,

  glass: `
    <div class="w-sky"></div>
    <div class="w-blobs"><i></i><i></i><i></i><i></i></div>
    <div class="w-caustic"></div>
    <div class="w-shards"><i></i><i></i><i></i></div>`,

  editorial: `
    <div class="w-parchment"></div>
    <div class="w-monogram">ه</div>
    <div class="w-sweep"></div>
    <div class="w-ornament"></div>`,

  clay: `
    <div class="w-sky"></div>
    <div class="w-clay-blobs"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="w-clay-floor"></div>`,

  winter: `
    <div class="w-sky"></div>
    <div class="w-moon"></div>
    <div class="w-aurora"><i></i><i></i><i></i></div>
    <div class="w-pines"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="w-snow-ground"></div>`,

  spring: `
    <div class="w-sky"></div>
    <div class="w-branch">${BRANCH_SVG}</div>
    <div class="w-butterflies"><i></i><i></i><i></i></div>
    <div class="w-haze"></div>`,

  summer: `
    <div class="w-sky"></div>
    <div class="w-sun"><i></i></div>
    <div class="w-rays"></div>
    <div class="w-birds"><i></i><i></i><i></i></div>
    <div class="w-sea"><span></span><span></span><span></span><span></span></div>
    <div class="w-palm">${PALM_SVG}</div>
    <div class="w-haze"></div>`,

  autumn: `
    <div class="w-sky"></div>
    <div class="w-sun low"></div>
    <div class="w-branch autumn">${BRANCH_SVG}</div>
    <div class="w-wind"><i></i><i></i><i></i></div>
    <div class="w-ground"></div>`,

  roblox: `
    <div class="w-sky"></div>
    <div class="w-clouds blocky"><i></i><i></i></div>
    <div class="w-ring"></div>
    <div class="w-platforms"><i></i><i></i><i></i></div>
    <div class="w-studs"><i></i><i></i><i></i><i></i></div>`,

  egyptian: `
    <div class="w-sky"></div>
    <div class="w-sun egypt"><i></i></div>
    <div class="w-pyramids"><i></i><i></i><i></i></div>
    <div class="w-temple">
      <div class="w-pylon left"></div>
      <div class="w-pylon right"></div>
      <div class="w-lintel"></div>
      <div class="w-columns"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="w-glyph-row"><span>𓂀</span><span>𓆣</span><span>𓋹</span><span>𓇳</span><span>𓆸</span><span>𓅓</span><span>𓊽</span><span>𓏏</span></div>
      <div class="w-glyph-row lower"><span>𓋹</span><span>𓇳</span><span>𓂀</span><span>𓆣</span><span>𓏏</span><span>𓆸</span><span>𓅓</span><span>𓊽</span></div>
    </div>
    <div class="w-glyph-band" aria-hidden="true">𓂀 𓆣 𓋹 𓇳 𓆸 𓅓 𓊽 𓏏 𓂀 𓆣 𓋹 𓇳</div>
    <div class="w-nile"><i></i><i></i></div>
    <div class="w-sand"></div>`,
});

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
    const active = enabled && !reduced;
    const world = WEATHER[skin] ? skin : 'foliage';
    host.hidden = !active;
    root.dataset.motion = active ? 'on' : 'off';
    root.dataset.world = world;
    root.classList.toggle('theme-custom-cursor', active && finePointer);
    host.dataset.world = world;
    host.classList.toggle('is-static', !active);
    host.classList.toggle('is-playing', playing);
    host.classList.toggle('is-paused', !playing);
    if (!active) return;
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
    if (!enabled || reduced || !finePointer) return;
    const x = Math.min(window.innerWidth, Math.max(0, event.clientX));
    const y = Math.min(window.innerHeight, Math.max(0, event.clientY));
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
