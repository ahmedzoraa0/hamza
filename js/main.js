/**
 * Hamza Main ES Module Entry Point.
 * Attaches the native Tauri v2 Desktop Bridge and bootstraps either:
 * - The Top-Level Multi-Tab Workspace Shell, OR
 * - An independent Tab Player Instance.
 */

import { attachDesktopBridge } from './core/desktop-bridge.js';
import { initWorkspaceShell } from './ui/workspace-shell.js';
import { initPlayerApp } from './app/player-app.js';
import { applyAndroidRules } from './core/android-rules.js';
import { initCustomSelect } from './ui/custom-select.js';

import { watchFailures } from './player/diagnostics.js';
watchFailures(window);
const bridge = attachDesktopBridge(window);
const isAndroidApp = Boolean(bridge && bridge.isAndroid);
if (isAndroidApp) {
  document.documentElement.classList.add('is-android');
  // Touch-first rules: no page zoom, no desktop context menus, no text selection outside inputs
  applyAndroidRules(document, window);
}

// Themed dropdown sheet instead of the OS-native <select> popup (every platform)
initCustomSelect(document, window);

const urlParams = new URLSearchParams(window.location.search);
const currentTabId = urlParams.get('hamza_tab');
const isInitialTab = urlParams.get('hamza_init') === '1';
const isTabFrame = Boolean(currentTabId) && window.parent && window.parent !== window;

if (!currentTabId && !isAndroidApp) {
  initWorkspaceShell();
} else {
  initPlayerApp({
    currentTabId: currentTabId || 'android_main',
    isInitialTab: isAndroidApp ? true : isInitialTab,
    isTabFrame: isAndroidApp ? false : isTabFrame,
  });
}
