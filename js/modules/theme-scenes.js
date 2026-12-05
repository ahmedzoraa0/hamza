/**
 * Line-art worlds for the Hamza theme stages.
 *
 * Direction: a near-black canvas, two or three fixed colours per theme, thin
 * strokes only. No fills, no gradients, no cartoon scenes. Every scene is a
 * single inline SVG so it scales on desktop and phone without extra assets.
 *
 * Each scene carries one restrained motion class:
 *   dash    - slow dash-offset travel along thin rules and glyph rows
 *   breathe - very slow opacity breathing
 *   drift   - a few pixels of vertical float
 *   spin    - a very slow rotation around the scene centre
 */

const V = 'viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice"';

const rep = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join('');

/* --- Egyptian: columns both sides, cartouches with real glyph columns. No pyramids. --- */

// Glyphs are drawn in a 24 x 34 box, origin at the top-left, stroke only.
const GLYPHS = {
  ankh: '<circle cx="12" cy="9" r="6"/><path d="M12 15 V32 M4 19 H20"/>',
  eye: '<path d="M2 16 Q12 6 22 16 Q12 26 2 16 Z"/><circle cx="12" cy="16" r="3"/><path d="M6 22 L3 32 M5 10 Q12 4 19 10"/>',
  water: '<path d="M2 10 q5 -5 10 0 t10 0 M2 20 q5 -5 10 0 t10 0 M2 30 q5 -5 10 0 t10 0"/>',
  bird: '<path d="M5 24 Q3 14 12 12 Q21 10 22 17 Q22 24 13 25 Q7 26 5 24 Z"/><path d="M13 12 L17 7 L21 8 M10 25 V32 M17 24 V31"/>',
  reed: '<path d="M12 32 V9"/><path d="M12 9 Q3 4 5 15 Q10 18 12 9 Z M12 9 Q21 4 19 15 Q14 18 12 9 Z"/>',
  scarab: '<ellipse cx="12" cy="20" rx="6" ry="9"/><path d="M8 11 Q12 5 16 11 M12 12 V29 M6 16 L2 12 M18 16 L22 12 M6 25 L2 29 M18 25 L22 29"/>',
  sun: '<circle cx="12" cy="17" r="7"/><path d="M12 6 V3 M12 28 V31"/>',
  seated: '<circle cx="12" cy="7" r="3.4"/><path d="M9 12 V23 H15 M9 15 L4 19 M9 23 V30 H17 M9 26 H4"/>',
};

const glyph = (name, x, y, scale = 1, cls = '') =>
  `<g${cls ? ` class="${cls}"` : ''} transform="translate(${x} ${y}) scale(${scale})">${GLYPHS[name]}</g>`;

const EGYPT_COLUMNS = [
  ['ankh', 'water', 'bird', 'reed'],
  ['eye', 'scarab', 'sun', 'seated'],
];

const egyptColumn = (x) => `
  <path class="l1" d="M${x - 27} 176 V724 M${x + 27} 176 V724 M${x - 9} 196 V706 M${x + 9} 196 V706"/>
  <path class="l2" d="M${x - 40} 176 q40 -24 80 0 M${x - 40} 176 H${x + 40} M${x - 46} 724 H${x + 46} M${x - 36} 740 H${x + 36}"/>`;

const egyptCartouche = (cx, cy, order) => `
  <ellipse class="l1" cx="${cx}" cy="${cy}" rx="72" ry="164"/>
  <path class="l2" d="M${cx - 24} ${cy + 166} H${cx + 24}"/>
  ${order.map((names, col) => names.map((name, row) =>
    glyph(name, cx - 34 + col * 34, cy - 128 + row * 66, 1, 'l2')).join('')).join('')}`;

const egyptBand = (y, scale, cls) => rep(14, (i) => {
  const names = ['ankh', 'water', 'eye', 'reed', 'bird', 'sun', 'scarab', 'seated'];
  return glyph(names[i % names.length], 96 + i * 74, y, scale, cls);
});

const egyptian = `
  <svg class="ls" ${V} aria-hidden="true">
    <path class="l2 dash" d="M40 92 H1160 M40 156 H1160"/>
    <g class="breathe">${egyptBand(104, 0.7, 'l2')}</g>
    ${egyptColumn(118)}${egyptColumn(252)}${egyptColumn(948)}${egyptColumn(1082)}
    ${egyptCartouche(420, 340, EGYPT_COLUMNS)}
    ${egyptCartouche(780, 340, [EGYPT_COLUMNS[1], EGYPT_COLUMNS[0]])}
    <path class="l2" d="M0 748 H1200"/>
    <g class="l3">${egyptBand(700, 0.5, 'l3')}</g>
  </svg>`;

/* --- Minecraft: isometric block outlines and a stepped ridge. --- */
const cube = (x, y, s = 60) => `
  <path d="M${x} ${y - s} L${x + s} ${y - s / 2} L${x + s} ${y + s / 2} L${x} ${y + s} L${x - s} ${y + s / 2} L${x - s} ${y - s / 2} Z"/>
  <path class="l2" d="M${x - s} ${y - s / 2} L${x} ${y} L${x + s} ${y - s / 2} M${x} ${y} V${y + s}"/>`;

const minecraft = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="drift">
      ${cube(210, 560)}${cube(330, 500)}${cube(330, 620)}${cube(930, 540)}${cube(1050, 600)}
    </g>
    <path class="l2 dash" d="M0 700 H1200"/>
    <path class="l3" d="M0 760 H1200 M0 640 H1200"/>
  </svg>`;

/* --- Lego: stud grid and one brick outline. --- */
const lego = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="breathe">
      ${rep(6, (i) => `<circle cx="${150 + i * 90}" cy="300" r="17" class="l1"/>`)}
      ${rep(6, (i) => `<circle cx="${150 + i * 90}" cy="404" r="17" class="l1"/>`)}
    </g>
    <path class="l2" d="M96 250 H654 M96 354 H654 M96 250 V354 M654 250 V354"/>
    <path class="l3" d="M720 620 H1140 M720 700 H1140 M720 620 V700 M1140 620 V700"/>
    ${rep(4, (i) => `<circle cx="${770 + i * 90}" cy="660" r="14" class="l2"/>`)}
  </svg>`;

/* --- Mario: block row, brick band, pipe outline. --- */
const mario = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="breathe">
      ${rep(3, (i) => `<rect x="${180 + i * 110}" y="210" width="70" height="70" rx="4" class="l1"/><path d="M${215 + i * 110} 232 v26 M${202 + i * 110} 245 h26" class="l2"/>`)}
    </g>
    <path class="l2 dash" d="M120 380 H620 M120 440 H620"/>
    <path class="l3" d="M120 380 V440 M180 380 V440 M240 380 V440 M300 380 V440 M360 380 V440 M420 380 V440 M480 380 V440 M540 380 V440 M620 380 V440"/>
    <path class="l1" d="M880 700 V520 h120 V700 M860 520 h160"/>
  </svg>`;

/* --- Retro 95: two window outlines. --- */
const retro95 = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="drift">
      <path class="l1" d="M150 240 h360 v220 h-360 z M150 268 h360"/>
      <path class="l2" d="M330 400 h440 v240 h-440 z M330 428 h440 M330 560 h440"/>
    </g>
    <path class="l3" d="M0 730 H1200"/>
  </svg>`;

/* --- Terminal: prompt frame, cursor, faint text rules. --- */
const terminal = `
  <svg class="ls" ${V} aria-hidden="true">
    <path class="l2" d="M120 200 H1080 V600 H120 Z"/>
    <path class="l1" d="M170 280 l40 30 l-40 30"/>
    <path class="l1 breathe" d="M232 310 h26"/>
    ${rep(5, (i) => `<path class="l3" d="M170 ${360 + i * 44} H${720 - i * 40}"/>`)}
    <path class="l2 dash" d="M0 660 H1200"/>
  </svg>`;

/* --- Cyber: hex grid and circuit rules. --- */
const hexPath = (cx, cy, r = 46) => {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  });
  return `<path d="M${pts.join(' L')} Z"/>`;
};

const cyber = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="breathe">${rep(3, (i) => hexPath(300 + i * 118, 300, 48))}${rep(2, (i) => hexPath(360 + i * 118, 386, 48))}</g>
    <path class="l2 dash" d="M120 560 H520 l40 -40 H860 l40 40 H1080"/>
    <path class="l3" d="M120 620 H1080 M120 680 H1080"/>
  </svg>`;

/* --- Hi-Fi: speaker rings and a VU arc. --- */
const hifi = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="breathe">
      <circle cx="330" cy="420" r="120" class="l1"/><circle cx="330" cy="420" r="58" class="l2"/>
      <circle cx="870" cy="420" r="120" class="l1"/><circle cx="870" cy="420" r="58" class="l2"/>
    </g>
    <path class="l2" d="M240 640 A 360 360 0 0 1 960 640"/>
    ${rep(11, (i) => {
      const a = Math.PI + (Math.PI / 10) * i;
      const x1 = 600 + 340 * Math.cos(a);
      const y1 = 640 + 340 * Math.sin(a);
      const x2 = 600 + 318 * Math.cos(a);
      const y2 = 640 + 318 * Math.sin(a);
      return `<path class="l3" d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
    })}
  </svg>`;

/* --- Glass: overlapping rounded frames. --- */
const glass = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="drift">
      <rect x="230" y="210" width="360" height="240" rx="26" class="l1"/>
      <rect x="330" y="300" width="360" height="240" rx="26" class="l2"/>
      <rect x="610" y="250" width="360" height="240" rx="26" class="l3"/>
    </g>
    <path class="l3 dash" d="M120 700 H1080"/>
  </svg>`;

/* --- Editorial: rule frame and an outlined serif ha. --- */
const editorial = `
  <svg class="ls" ${V} aria-hidden="true">
    <path class="l1" d="M120 120 H1080 V680 H120 Z"/>
    <path class="l2" d="M150 150 H1050 V650 H150 Z"/>
    <text x="600" y="520" text-anchor="middle" class="l1 breathe" style="font: 400 300px 'Amiri','Cairo',serif; fill: none;">ه</text>
    <path class="l3" d="M300 600 H900"/>
  </svg>`;

/* --- Clay: soft blob outlines. --- */
const clay = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="drift">
      <ellipse cx="360" cy="380" rx="150" ry="118" class="l1"/>
      <ellipse cx="700" cy="440" rx="120" ry="150" class="l2"/>
      <ellipse cx="900" cy="330" rx="90" ry="86" class="l3"/>
    </g>
  </svg>`;

/* --- Winter: pine outlines and a snowflake. --- */
const winter = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="drift">
      <path class="l1" d="M260 620 L330 470 L400 620 Z M300 560 L330 500 L360 560"/>
      <path class="l2" d="M880 640 L960 460 L1040 640 Z M916 566 L960 492 L1004 566"/>
    </g>
    <g class="spin" transform-origin="600 300">
      ${rep(6, (i) => {
        const a = (Math.PI / 3) * i;
        const x = 600 + 70 * Math.cos(a);
        const y = 300 + 70 * Math.sin(a);
        return `<path class="l2" d="M600 300 L${x.toFixed(1)} ${y.toFixed(1)}"/>`;
      })}
      <circle cx="600" cy="300" r="70" class="l3"/>
    </g>
    <path class="l3" d="M0 700 H1200"/>
  </svg>`;

/* --- Spring: branch, blossoms, small leaf arcs. --- */
const spring = `
  <svg class="ls" ${V} aria-hidden="true">
    <path class="l1" d="M120 700 q180 -60 300 -190 q70 -80 190 -120"/>
    <g class="breathe">
      ${rep(5, (i) => `<circle cx="${330 + i * 92}" cy="${520 - i * 54}" r="15" class="l2"/>`)}
      ${rep(4, (i) => `<path class="l3" d="M${250 + i * 80} ${600 - i * 46} q22 -18 44 0 q-22 18 -44 0 z"/>`)}
    </g>
  </svg>`;

/* --- Summer: sun arcs and horizon rules. No palm. --- */
const summer = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="spin" transform-origin="600 300">
      <circle cx="600" cy="300" r="120" class="l1"/>
      ${rep(12, (i) => {
        const a = (Math.PI / 6) * i;
        const x1 = 600 + 140 * Math.cos(a);
        const y1 = 300 + 140 * Math.sin(a);
        const x2 = 600 + 170 * Math.cos(a);
        const y2 = 300 + 170 * Math.sin(a);
        return `<path class="l2" d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
      })}
    </g>
    <path class="l2 dash" d="M0 560 H1200"/>
    ${rep(3, (i) => `<path class="l3" d="M0 ${620 + i * 46} q60 -16 120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0 t120 0"/>`)}
  </svg>`;

/* --- Autumn: leaf outline with veins. --- */
const autumn = `
  <svg class="ls" ${V} aria-hidden="true">
    <path class="l1" d="M600 200 q140 60 150 210 q-70 130 -150 170 q-80 -40 -150 -170 q10 -150 150 -210 z"/>
    <path class="l2" d="M600 220 V560 M600 320 l-90 -60 M600 320 l90 -60 M600 420 l-70 -40 M600 420 l70 -40"/>
    <path class="l3 dash" d="M120 700 H1080"/>
  </svg>`;

/* --- Roblox: stacked block outlines with studs. --- */
const roblox = `
  <svg class="ls" ${V} aria-hidden="true">
    <g class="drift">
      <rect x="220" y="480" width="200" height="120" rx="10" class="l1"/>
      <rect x="300" y="360" width="200" height="120" rx="10" class="l2"/>
      <rect x="820" y="500" width="200" height="120" rx="10" class="l1"/>
      ${rep(2, (i) => `<circle cx="${300 + i * 70}" cy="480" r="13" class="l2"/>`)}
    </g>
    <path class="l3" d="M0 700 H1200"/>
  </svg>`;

/* --- Foliage: trunk, canopy arcs, leaf veins. --- */
const foliage = `
  <svg class="ls" ${V} aria-hidden="true">
    <path class="l1" d="M600 740 V430 M600 520 l-70 -60 M600 560 l80 -70 M600 620 l-60 -50"/>
    <g class="breathe">
      <path class="l2" d="M600 430 q-180 -40 -230 -200 q160 10 230 200 z"/>
      <path class="l2" d="M600 430 q180 -40 230 -200 q-160 10 -230 200 z"/>
      <path class="l3" d="M600 430 q-60 -140 -170 -190 M600 430 q60 -140 170 -190"/>
    </g>
    <path class="l3 dash" d="M0 760 H1200"/>
  </svg>`;

export const SCENES = Object.freeze({
  foliage,
  minecraft,
  lego,
  mario,
  retro95,
  terminal,
  cyber,
  hifi,
  glass,
  editorial,
  clay,
  winter,
  spring,
  summer,
  autumn,
  roblox,
  egyptian,
});
