/**
 * Hamza Theme Player Catalog — 11 visual themes in light and dark modes.
 * Themes range from signature green identity to seasonal and atmospheric palettes while transforming
 * surface materials, supporting accent palettes, box geometry, borders, shadows, controls & typography.
 */

export const DEFAULT_SKIN = 'foliage';
export const SKIN_STORAGE_KEY = 'hamza_skin';

export { worlds as SKINS } from '../player/worlds.js';
import { worlds as SKINS } from '../player/worlds.js';

export const SKIN_IDS = new Set(SKINS.map((s) => s.id));

export function isValidSkin(skinId) {
  return typeof skinId === 'string' && SKIN_IDS.has(skinId);
}

/**
 * Skins that shipped before v1.15.0 and were retired when the seasonal worlds
 * landed. Anyone still holding one of these in storage keeps the closest match
 * instead of being reset to the default skin without notice.
 */
export const LEGACY_SKIN_MAP = Object.freeze({
  arcade: 'roblox',
  brutalist: 'islamic',
  blueprint: 'glass',
  pebble: 'autumn',
});

export function sanitizeSkin(skinId) {
  if (isValidSkin(skinId)) return skinId;
  const legacy = typeof skinId === 'string' ? LEGACY_SKIN_MAP[skinId.trim().toLowerCase()] : '';
  return legacy && isValidSkin(legacy) ? legacy : DEFAULT_SKIN;
}

export function getSkinMeta(skinId) {
  const id = sanitizeSkin(skinId);
  return SKINS.find((s) => s.id === id) || SKINS[0];
}
