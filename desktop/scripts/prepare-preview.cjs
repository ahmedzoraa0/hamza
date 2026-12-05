// @ts-nocheck
/**
 * Turn the tree into a side-by-side preview build (Android APK).
 *
 * The preview installs as its own application id, so it sits next to the stable
 * app with its own data and can never replace it, and its updater is cut off from
 * the production release feed so neither build can pull the other one in.
 *
 * Runs after prepare-ci.cjs, before `tauri android init`.
 *
 * Env:
 *   AAZ_ANDROID_APP_ID  installed application id (default com.aaz.player.preview)
 *   AAZ_APP_LABEL       launcher label (default همزة Preview)
 */
const fs = require('fs');
const path = require('path');

const desktopDir = path.resolve(__dirname, '..');
const tauriDir = path.join(desktopDir, 'src-tauri');

const PREVIEW_APP_ID = (process.env.AAZ_ANDROID_APP_ID || 'com.aaz.player.preview').trim();
const APP_LABEL = (process.env.AAZ_APP_LABEL || 'همزة Preview').trim();

if (!/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(PREVIEW_APP_ID)) {
  console.error(`[prepare-preview] Invalid AAZ_ANDROID_APP_ID: ${PREVIEW_APP_ID}`);
  process.exit(1);
}

const tauriConfPath = path.join(tauriDir, 'tauri.conf.json');
const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
const stableIdentifier = String(tauriConf.identifier || '').trim();
if (!stableIdentifier) {
  console.error('[prepare-preview] tauri.conf.json has no identifier.');
  process.exit(1);
}
if (PREVIEW_APP_ID === stableIdentifier) {
  console.error('[prepare-preview] The preview application id must differ from the stable one.');
  process.exit(1);
}

// The Rust updater reads this at compile time. Empty repo + empty key + preview flag
// makes aaz_check_updates answer "preview", and download/install refuse outright.
const repoCfgPath = path.join(tauriDir, 'src', 'repo_config.json');
fs.writeFileSync(
  repoCfgPath,
  JSON.stringify({ repo: '', updaterPublicKey: '', preview: true }, null, 2) + '\n',
  'utf8'
);

// configure-android.cjs reads these to set the installed id and the launcher label.
const envFile = process.env.GITHUB_ENV;
if (envFile) {
  fs.appendFileSync(envFile, `AAZ_ANDROID_APP_ID=${PREVIEW_APP_ID}\nAAZ_APP_LABEL=${APP_LABEL}\n`, 'utf8');
}

console.log(
  `[prepare-preview] Side-by-side preview: applicationId=${PREVIEW_APP_ID}, label=${APP_LABEL}, ` +
  `stable identifier stays ${stableIdentifier}, updater disabled.`
);
