export const MOTION_STORAGE_KEY = 'aaz_theme_motion_v1';

const WORLDS = Object.freeze({
  foliage: { glyphs: ['❧', '✧', '·'], count: 9, className: 'is-foliage' },
  minecraft: { glyphs: ['▪', '■', '▧'], count: 10, className: 'is-voxel' },
  lego: { glyphs: ['●', '○', '▪'], count: 9, className: 'is-brick' },
  mario: { glyphs: ['★', '✦', '●'], count: 9, className: 'is-arcade' },
  retro95: { glyphs: ['▰', '▪', '✦'], count: 7, className: 'is-retro' },
  terminal: { glyphs: ['0', '1', '·'], count: 8, className: 'is-terminal' },
  cyber: { glyphs: ['+', '⌁', '◇'], count: 9, className: 'is-cyber' },
  hifi: { glyphs: ['◖', '◗', '♪'], count: 10, className: 'is-hifi' },
  glass: { glyphs: ['✧', '◇', '·'], count: 9, className: 'is-glass' },
  editorial: { glyphs: ['·', '✦', '—'], count: 7, className: 'is-editorial' },
  clay: { glyphs: ['●', '○', '◌'], count: 8, className: 'is-clay' },
  winter: { glyphs: ['❄', '✧', '❅'], count: 15, className: 'is-winter' },
  spring: { glyphs: ['✿', '❀', '❋'], count: 12, className: 'is-spring' },
  summer: { glyphs: ['✦', '✧', '·'], count: 10, className: 'is-summer' },
  autumn: { glyphs: ['🍂', '🍁', '❧'], count: 12, className: 'is-autumn' },
  roblox: { glyphs: ['■', '▣', '◆'], count: 9, className: 'is-block-party' },
  egyptian: { glyphs: ['𓆸', '𓂀', '𓇳', '𓆣', '𓋹'], count: 10, className: 'is-ancient-egypt' },
});

export const THEME_MOTION_IDS = Object.freeze(Object.keys(WORLDS));

export function sanitizeThemeMotion(value) {
  return !(value === false || value === 0 || value === 'off' || value === 'false');
}

export function createThemeMotionController(root = typeof document !== 'undefined' ? document.documentElement : null) {
  if (!root || typeof document === 'undefined' || typeof window === 'undefined') {
    return { setTheme() {}, setEnabled() {}, destroy() {} };
  }

  const host = document.createElement('div');
  host.className = 'theme-atmosphere';
  host.setAttribute('aria-hidden', 'true');
  host.innerHTML = '<div class="theme-atmosphere__wash"></div><div class="theme-atmosphere__orb"></div><div class="theme-atmosphere__particles"></div><div class="theme-atmosphere__cursor"></div>';
  document.body?.appendChild(host);

  const wash = host.querySelector('.theme-atmosphere__wash');
  const orb = host.querySelector('.theme-atmosphere__orb');
  const particles = host.querySelector('.theme-atmosphere__particles');
  const cursor = host.querySelector('.theme-atmosphere__cursor');
  const reduceQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia?.('(hover: hover) and (pointer: fine)');
  let skin = root.getAttribute('data-skin') || 'foliage';
  let enabled = true;
  let reduced = Boolean(reduceQuery?.matches);
  let finePointer = Boolean(finePointerQuery?.matches);
  let visible = !document.hidden;
  let interactive = false;

  const setInteractive = (value) => {
    interactive = Boolean(value);
    cursor?.classList.toggle('is-interactive', interactive);
  };

  function render() {
    const active = enabled && !reduced && visible && Boolean(WORLDS[skin]);
    root.dataset.motion = active ? 'on' : 'off';
    root.classList.toggle('theme-custom-cursor', active && finePointer);
    host.hidden = !active;
    if (!active) {
      setInteractive(false);
      return;
    }

    const world = WORLDS[skin];
    host.className = `theme-atmosphere ${world.className}`;
    wash?.setAttribute('data-world', skin);
    orb?.setAttribute('data-world', skin);
    cursor?.setAttribute('data-world', skin);
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < world.count; index += 1) {
      const particle = document.createElement('span');
      particle.className = 'theme-particle';
      particle.textContent = world.glyphs[index % world.glyphs.length];
      particle.style.left = `${(index * 37 + 17) % 97}%`;
      particle.style.setProperty('--particle-size', `${9 + ((index * 7) % 15)}px`);
      particle.style.setProperty('--particle-duration', `${14 + ((index * 11) % 16)}s`);
      particle.style.setProperty('--particle-delay', `-${(index * 13) % 25}s`);
      particle.style.setProperty('--particle-drift', `${((index * 19) % 120) - 60}px`);
      particle.style.setProperty('--particle-sway', `${((index * 23) % 80) - 40}px`);
      particle.style.setProperty('--particle-opacity', String(0.18 + ((index * 5) % 48) / 100));
      fragment.appendChild(particle);
    }
    particles?.replaceChildren(fragment);
  }

  function onPointerMove(event) {
    if (!enabled || reduced || !visible) return;
    const x = Math.max(0, Math.min(window.innerWidth, event.clientX));
    const y = Math.max(0, Math.min(window.innerHeight, event.clientY));
    root.style.setProperty('--theme-pointer-x', `${(x / Math.max(1, window.innerWidth)) * 100}%`);
    root.style.setProperty('--theme-pointer-y', `${(y / Math.max(1, window.innerHeight)) * 100}%`);
    if (cursor) cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function onPointerOver(event) {
    const target = event.target instanceof Element ? event.target : null;
    setInteractive(Boolean(target?.closest('button, a, [role="button"], input, select, .track-row, .tab-frame, .workspace-tab, .video-tool-btn')));
  }

  function onPointerOut(event) {
    const next = event.relatedTarget instanceof Element ? event.relatedTarget : null;
    setInteractive(Boolean(next?.closest('button, a, [role="button"], input, select, .track-row, .tab-frame, .workspace-tab, .video-tool-btn')));
  }

  function onVisibilityChange() {
    visible = !document.hidden;
    render();
  }

  function onReduceChange(event) {
    reduced = Boolean(event.matches);
    render();
  }

  function onPointerCapabilityChange(event) {
    finePointer = Boolean(event.matches);
    render();
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerover', onPointerOver, { passive: true });
  document.addEventListener('pointerout', onPointerOut, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  reduceQuery?.addEventListener?.('change', onReduceChange);
  finePointerQuery?.addEventListener?.('change', onPointerCapabilityChange);
  render();

  return {
    setTheme(value) {
      skin = typeof value === 'string' && WORLDS[value] ? value : 'foliage';
      render();
    },
    setEnabled(value) {
      enabled = sanitizeThemeMotion(value);
      render();
    },
    destroy() {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerout', onPointerOut);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reduceQuery?.removeEventListener?.('change', onReduceChange);
      finePointerQuery?.removeEventListener?.('change', onPointerCapabilityChange);
      root.classList.remove('theme-custom-cursor');
      delete root.dataset.motion;
      host.remove();
    },
  };
}
