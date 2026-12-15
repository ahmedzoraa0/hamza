#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');

function walkJsFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJsFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    },
    _raw: map,
  };
}

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err && err.stack ? err.stack : err}`);
  }
}

async function main() {
  console.log('\nHamza Automated Test Suite\n================================');

  const messaging = await import(pathToFileURL(path.join(ROOT, 'js/core/messaging.js')).href);
  const fileUtils = await import(pathToFileURL(path.join(ROOT, 'js/utils/file-utils.js')).href);
  const timeUtils = await import(pathToFileURL(path.join(ROOT, 'js/utils/time-utils.js')).href);
const lyricsPanelMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/lyrics-panel.js')).href);
  const artworkCacheMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/artwork-cache.js')).href);
  const errorHandlerMod = await import(pathToFileURL(path.join(ROOT, 'js/utils/error-handler.js')).href);
  const playlistIo = await import(pathToFileURL(path.join(ROOT, 'js/modules/playlist-io.js')).href);
  const storageMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/storage-manager.js')).href);
  const themesCatalog = await import(pathToFileURL(path.join(ROOT, 'js/modules/themes-catalog.js')).href);
  const historyMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/history-manager.js')).href);
  const libraryMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/library-manager.js')).href);
  const shortcutsMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/shortcuts-manager.js')).href);
  const settingsMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/settings-manager.js')).href);
  const subtitleStyleMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/subtitle-style.js')).href);
  const trackIdMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/track-identity.js')).href);
  const subMatcherMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/subtitle-matcher.js')).href);
  const mediaRefMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/media-ref.js')).href);
  const desktopBridgeMod = await import(pathToFileURL(path.join(ROOT, 'js/core/desktop-bridge.js')).href);
  const mobileGesturesMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/mobile-gestures.js')).href);
  const virtualListMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/virtual-list.js')).href);

  // 1. JS Syntax Validation
  await runTest('All ES module files in js/ pass Node syntax check', () => {
    const files = walkJsFiles(path.join(ROOT, 'js'));
    assert.ok(files.length >= 10, `Expected >=10 JS modules, got ${files.length}`);
    for (const f of files) {
      execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
    }
  });

  // 2. Security: No wildcard postMessage in app/ui and strict CSP in tauri.conf.json
  await runTest('Security: Zero wildcard postMessage in app/ui & strict CSP in tauri.conf.json', () => {
    const shellCode = fs.readFileSync(path.join(ROOT, 'js/ui/workspace-shell.js'), 'utf8');
    const appCode = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.equal(shellCode.includes("postMessage("), false, 'workspace-shell must use sendSafeMessage');
    assert.equal(appCode.includes("postMessage("), false, 'player-app must use sendSafeMessage');

    const tauriConf = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/tauri.conf.json'), 'utf8')
    );
    const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const desktopPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/package.json'), 'utf8'));
    const cargoToml = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/Cargo.toml'), 'utf8');
    const cargoVerMatch = cargoToml.match(/^version\s*=\s*"([^"]+)"/m);
    assert.ok(cargoVerMatch, 'Cargo.toml must declare a version');
    assert.match(desktopPkg.version, /^\d+\.\d+\.\d+$/, 'Version must follow semver');
    assert.equal(rootPkg.version, desktopPkg.version, 'Root package.json version must match desktop/package.json');
    assert.equal(tauriConf.version, desktopPkg.version, 'tauri.conf.json version must match desktop/package.json');
    assert.equal(cargoVerMatch[1], desktopPkg.version, 'Cargo.toml version must match desktop/package.json');
    const csp = tauriConf.app?.security?.csp;
    assert.equal(typeof csp, 'string', 'CSP must be a non-null string');
    assert.ok(csp.includes("script-src 'self'"), 'CSP must enforce script-src self');
    assert.ok(!/script-src[^;]*unsafe-inline/.test(csp), 'CSP script-src must not allow unsafe-inline');
    assert.ok(csp.includes("object-src 'none'"), 'CSP must disable object-src');
    assert.ok(csp.includes('http://aazmedia.localhost'), 'CSP must allow aazmedia protocol');

    // Verify zero inline event handlers in index.html
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.equal(/\son[a-z]+\s*=/i.test(html), false, 'index.html must not have inline on*= handlers');
    assert.ok(html.includes('href="./css/styles.css"'), 'index.html must link external CSS');
    assert.ok(html.includes('src="./js/main.js"'), 'index.html must load ES module main.js');
  });

  // 3. Cross-Window Messaging Hardening PoC
  await runTest('Security: messaging.js blocks untrusted origin, unknown source, spoofed tabId & invalid types', () => {
    const origin = 'http://tauri.localhost';
    const fakeIframeWin = { id: 'iframe1' };
    const attackerWin = { id: 'evil' };
    const parentWin = { id: 'parent' };
    const resolveTab = (src) => (src === fakeIframeWin ? { id: 'tab_1' } : null);

    // Reject wrong origin
    assert.equal(
      messaging.receiveTabMessage(
        { origin: 'https://evil.example', source: fakeIframeWin, data: { type: 'aaz-tab-ready', tabId: 'tab_1' } },
        resolveTab,
        origin
      ),
      null
    );

    // Reject wrong source window
    assert.equal(
      messaging.receiveTabMessage(
        { origin, source: attackerWin, data: { type: 'aaz-tab-ready', tabId: 'tab_1' } },
        resolveTab,
        origin
      ),
      null
    );

    // Reject spoofed tabId
    assert.equal(
      messaging.receiveTabMessage(
        { origin, source: fakeIframeWin, data: { type: 'aaz-close-tab', tabId: 'tab_999' } },
        resolveTab,
        origin
      ),
      null
    );

    // Reject unknown message type
    assert.equal(
      messaging.receiveTabMessage(
        { origin, source: fakeIframeWin, data: { type: 'aaz-exec-shell', tabId: 'tab_1' } },
        resolveTab,
        origin
      ),
      null
    );

    // Accept valid Tab -> Shell message
    const okTab = messaging.receiveTabMessage(
      {
        origin,
        source: fakeIframeWin,
        data: { type: 'aaz-tab-state', tabId: 'tab_1', title: 'Movie', isPlaying: true, hasMedia: true, kind: 'video' },
      },
      resolveTab,
      origin
    );
    assert.ok(okTab && okTab.message.title === 'Movie' && okTab.message.isPlaying === true);

    // Reject Shell -> Tab from wrong source
    assert.equal(
      messaging.receiveShellMessage(
        { origin, source: attackerWin, data: { type: 'aaz-open-external', paths: ['C:/video.mp4'] } },
        parentWin,
        origin
      ),
      null
    );

    // Accept valid Shell -> Tab message
    const okShell = messaging.receiveShellMessage(
      { origin, source: parentWin, data: { type: 'aaz-open-external', paths: ['C:/video.mp4'] } },
      parentWin,
      origin
    );
    assert.deepEqual(okShell, { type: 'aaz-open-external', paths: ['C:/video.mp4'] });
  });

  // 4. Storage Migrations (v3 -> v4) & Backup/Restore
  await runTest('Storage: non-destructive v3 -> v4 migration with pre-migration backup & JSON backup/restore', () => {
    const v3Legacy = {
      volume: 0.72,
      playbackRate: 1.25,
      starredKeys: ['track_a.mp4'],
      progressByKey: { 'track_a.mp4': { time: 45, duration: 300 } },
      savedPlaylists: [{ id: 'pl_1', name: 'Favorites', trackCount: 2 }],
    };
    const mem = createMemoryStorage({
      aaz_media_player_state_v3: JSON.stringify(v3Legacy),
    });
    const sm = storageMod.createStorageManager(mem);
    const loaded = sm.load();

    assert.equal(loaded.schemaVersion, 4);
    assert.equal(loaded.volume, 0.72);
    assert.equal(loaded.playbackSettings.defaultPlaybackRate, 1.25);
    assert.deepEqual(loaded.starredKeys, ['track_a.mp4']);
    assert.equal(loaded.savedPlaylists.length, 1);
    assert.equal(loaded.savedPlaylists[0].name, 'Favorites');
    // Pre-migration backup created automatically
    assert.ok(mem.getItem(storageMod.BACKUP_PRE_V4_KEY), 'Pre-migration v3 backup must exist');

    // Backup export & restore into fresh storage
    const backupJson = sm.exportBackupJson({ theme: 'light', lang: 'ar' });
    const freshMem = createMemoryStorage();
    const sm2 = storageMod.createStorageManager(freshMem);
    const res = sm2.importBackupJson(backupJson);
    assert.equal(res.ok, true);
    assert.equal(res.state.savedPlaylists[0].name, 'Favorites');
    assert.equal(res.prefs.lang, 'ar');

    // Malformed backup rejected cleanly
    assert.equal(sm2.importBackupJson('{not valid json').ok, false);
    assert.equal(sm2.importBackupJson('{"foo":"bar"}').ok, false);
  });

  // 5. Playlist Import / Export Round-Trip (.XSPF, .M3U8, .PLS)
  await runTest('Playlist I/O: XSPF, M3U8, and PLS round-trip export & import + malformed safety', () => {
    const tracks = [
      { title: 'Episode 1 & Intro', fullPath: 'C:/Videos/ep1.mp4', duration: 120 },
      { title: 'Soundtrack', fullPath: 'C:/Music/theme.mp3', duration: 245 },
    ];

    for (const fmt of ['xspf', 'm3u8', 'pls']) {
      const exported = playlistIo.buildPlaylistExport(tracks, fmt, 'Test Mix');
      const parsed = playlistIo.parsePlaylistText(exported.content, `mix.${exported.ext}`);
      assert.equal(parsed.length, 2, `${fmt} should parse 2 entries`);
      assert.equal(parsed[0].location, 'C:/Videos/ep1.mp4');
      assert.equal(parsed[0].title, 'Episode 1 & Intro');
      assert.equal(parsed[1].location, 'C:/Music/theme.mp3');
    }

    assert.deepEqual(playlistIo.parsePlaylistText('', 'empty.m3u8'), []);
    assert.deepEqual(playlistIo.parsePlaylistText('### comment only', 'empty.m3u8'), []);
  });

  // 6. Subtitle SRT -> VTT + Timing Shift + Cast Query Param Joining
  await runTest('Subtitles & URL utils: SRT->VTT shift & Cast ?token=...&t=... safe joining', () => {
    const srt = '1\n00:00:01,000 --> 00:00:03,500\nHello World\n';
    const vtt = timeUtils.srtToWebVtt(srt, 1.5);
    assert.ok(vtt.startsWith('WEBVTT'));
    assert.ok(vtt.includes('00:00:02.500 --> 00:00:05.000'));

    const authedUrl = 'http://192.168.1.10:51234/media?token=abcdef123456';
    const busted = fileUtils.appendQueryParam(authedUrl, 't', 999);
    assert.equal(busted, 'http://192.168.1.10:51234/media?token=abcdef123456&t=999');

    const plainUrl = 'http://192.168.1.10:51234/media';
    assert.equal(fileUtils.appendQueryParam(plainUrl, 't', 999), 'http://192.168.1.10:51234/media?t=999');
  });

  // 7. Watch History (Record, Auto-Complete >=92%, Search, Remove, Clear, Privacy Pause)
  await runTest('Watch History: record, auto-complete >=92%, search, toggle, remove, clear & privacy pause', () => {
    const store = storageMod.createEmptyState();
    let recording = true;
    const hm = historyMod.createHistoryManager({
      getStore: () => store,
      persist: () => {},
      isRecordingEnabled: () => recording,
    });

    const entry = hm.recordPlay({ title: 'Inception', name: 'Inception.mp4', kind: 'video', fullPath: 'D:/Movies/Inception.mp4' }, 30, 100);
    assert.equal(entry.completed, false);
    assert.equal(hm.getEntries().length, 1);

    // Auto-complete at >=92%
    hm.updateProgress({ fullPath: 'D:/Movies/Inception.mp4' }, 94, 100);
    assert.equal(hm.getEntries()[0].completed, true);

    // Privacy pause stops new recordings
    recording = false;
    hm.recordPlay({ title: 'Private Clip', name: 'priv.mp4', kind: 'video', fullPath: 'D:/priv.mp4' }, 10, 50);
    assert.equal(hm.getEntries().length, 1);

    // Search & filter
    assert.equal(hm.query({ search: 'incep', filter: 'completed' }).length, 1);
    assert.equal(hm.query({ search: 'incep', filter: 'in-progress' }).length, 0);

    // Remove & clear
    assert.equal(hm.removeEntry(entry.id), true);
    assert.equal(hm.getEntries().length, 0);
    recording = true;
    hm.recordPlay({ title: 'Song', name: 'song.mp3', kind: 'audio' }, 5, 180);
    hm.clearAll();
    assert.equal(hm.getEntries().length, 0);
  });

  // 8. Media Library (User Folders, Search, Type Filter, Sort)
  await runTest('Media Library: add/remove folders, search, type filter & Name/Date/Duration sort', () => {
    const store = storageMod.createEmptyState();
    const lm = libraryMod.createLibraryManager({
      getStore: () => store,
      persist: () => {},
    });

    lm.addOrUpdateFolder('D:/Media', 'Media', [
      { name: 'b_clip.mp4', kind: 'video', fullPath: 'D:/Media/b_clip.mp4', mtimeMs: 1000, duration: 50 },
      { name: 'a_song.mp3', kind: 'audio', fullPath: 'D:/Media/a_song.mp3', mtimeMs: 5000, duration: 220 },
    ]);

    assert.equal(lm.getFolders().length, 1);
    assert.equal(lm.queryItems({ type: 'audio' }).length, 1);
    assert.equal(lm.queryItems({ search: 'clip' }).length, 1);
    assert.equal(lm.queryItems({ sortBy: 'name' })[0].name, 'a_song.mp3');
    assert.equal(lm.queryItems({ sortBy: 'date' })[0].name, 'a_song.mp3');
    assert.equal(lm.queryItems({ sortBy: 'duration' })[0].name, 'a_song.mp3');

    // Metadata fields support album/artist browsing and survive rescans.
    assert.equal(lm.updateItemMetadata('D:/Media/a_song.mp3', { artist: 'Nujabes', album: 'Modal Soul', genre: 'Jazz', year: 2005, trackNumber: 3, codec: 'FLAC', bitrate: 900, sampleRate: 44100 }), true);
    assert.equal(lm.queryItems({ search: 'modal soul' }).length, 1);
    assert.equal(lm.queryItems({ sortBy: 'artist' })[0].artist, 'Nujabes', 'Known artist values sort before empty metadata');
    assert.equal(lm.queryItems({ sortBy: 'year' })[0].year, 2005);
    lm.addOrUpdateFolder('D:/Media', 'Media', [
      { name: 'b_clip.mp4', kind: 'video', fullPath: 'D:/Media/b_clip.mp4', mtimeMs: 1000, duration: 50 },
      { name: 'a_song.mp3', kind: 'audio', fullPath: 'D:/Media/a_song.mp3', mtimeMs: 5000, duration: 220 },
    ]);
    assert.equal(lm.queryItems({ search: 'nujabes' }).length, 1);

    lm.updateItemDuration('D:/Media/b_clip.mp4', 900);
    assert.equal(lm.queryItems({ sortBy: 'duration' })[0].name, 'b_clip.mp4');

    assert.equal(lm.removeFolder('D:/Media'), true);
    assert.equal(lm.getFolders().length, 0);
  });

  // 9. Keyboard Shortcuts (Rebind, Conflict Detection, Reset, Input Exclusion)
  await runTest('Shortcuts: defaults, rebind, conflict detection, override, reset & input-field exclusion', () => {
    const store = storageMod.createEmptyState();
    const sm = shortcutsMod.createShortcutsManager({
      getStore: () => store,
      persist: () => {},
    });

    assert.equal(sm.getBinding('playPause'), 'Space');
    assert.equal(sm.matchAction({ key: ' ', code: 'Space', target: { tagName: 'BODY' } }), 'playPause');
    // Must ignore when typing in an input
    assert.equal(sm.matchAction({ key: ' ', code: 'Space', target: { tagName: 'INPUT' } }), null);

    // Conflict detection ('M' is already Mute)
    const conflict = sm.setBinding('fullscreen', 'M', { allowOverride: false });
    assert.equal(conflict.ok, false);
    assert.equal(conflict.reason, 'conflict');
    assert.equal(conflict.conflict.id, 'mute');

    // Rebind to unused combo
    const ok = sm.setBinding('fullscreen', 'Ctrl+Shift+F');
    assert.equal(ok.ok, true);
    assert.equal(sm.getBinding('fullscreen'), 'Ctrl+Shift+F');

    sm.resetAll();
    assert.equal(sm.getBinding('fullscreen'), 'F');
  });

  // 10. Playback Settings & Error Handler
  await runTest('Settings & Error Handler: clamping, persistence & bilingual user-safe errors', () => {
    const store = storageMod.createEmptyState();
    const setMgr = settingsMod.createSettingsManager({
      getStore: () => store,
      persist: () => {},
    });
    const updated = setMgr.update({ defaultVolume: 99, defaultPlaybackRate: 1.5, defaultSubtitleLang: 'ar' });
    assert.equal(updated.defaultVolume, 2, 'volume domain is 0..2 (200% overdrive)');
    assert.equal(updated.defaultPlaybackRate, 1.5);
    assert.equal(updated.defaultSubtitleLang, 'ar');

    const enErr = errorHandlerMod.formatUserError(
      errorHandlerMod.ErrorCategory.UPDATE,
      new Error('SHA-256 digest mismatch'),
      'en'
    );
    const arErr = errorHandlerMod.formatUserError(
      errorHandlerMod.ErrorCategory.NETWORK_DLNA,
      new Error('Not a private LAN address'),
      'ar'
    );
    assert.ok(enErr.includes('SHA-256'));
    assert.ok(arErr.includes('الشبكة المحلية'));

    // Bilingual NO_LAN_IP, Minisign signature refusal, and AUDIO_OUTPUT fallback notices
    const noLanEn = errorHandlerMod.formatUserError(
      errorHandlerMod.ErrorCategory.NETWORK_DLNA,
      new Error('NO_LAN_IP: No private local network IPv4 address was detected'),
      'en'
    );
    const noLanAr = errorHandlerMod.formatUserError(
      errorHandlerMod.ErrorCategory.NETWORK_DLNA,
      new Error('NO_LAN_IP: No private local network IPv4 address was detected'),
      'ar'
    );
    assert.ok(noLanEn.toLowerCase().includes('local network'));
    assert.ok(noLanAr.includes('شبكة محلية'));

    const sigEn = errorHandlerMod.formatUserError(
      errorHandlerMod.ErrorCategory.UPDATE,
      new Error('Update refused: missing cryptographic signature (.minisig)'),
      'en'
    );
    const sigAr = errorHandlerMod.formatUserError(
      errorHandlerMod.ErrorCategory.UPDATE,
      new Error('Update refused: missing cryptographic signature (.minisig)'),
      'ar'
    );
    assert.ok(sigEn.toLowerCase().includes('signature'));
    assert.ok(sigAr.includes('توقيع رقمي'));

    const audioOutEn = errorHandlerMod.formatUserError(
      errorHandlerMod.ErrorCategory.AUDIO_OUTPUT,
      new Error('NotFoundError'),
      'en'
    );
    const audioOutAr = errorHandlerMod.formatUserError(
      errorHandlerMod.ErrorCategory.AUDIO_OUTPUT,
      new Error('NotFoundError'),
      'ar'
    );
    assert.ok(audioOutEn.includes('System Default Output'));
    assert.ok(audioOutAr.includes('النظام الافتراضي'));

    const logged = [];
    const origWarn = console.warn;
    console.warn = (...args) => logged.push(args);
    try {
      const eh = errorHandlerMod.createErrorHandler({ showToast: () => {}, getLang: () => 'en' });
      eh.log('audio.ctx.setSinkId', new Error('sink unavailable'));
    } finally {
      console.warn = origWarn;
    }
    assert.equal(logged.length, 1);
    assert.equal(logged[0][0], '[Hamza:audio.ctx.setSinkId]');
  });

  // 11. Offline Bundled Fonts, CSP & File Associations (.ts excluded)
  await runTest('Packaging & Privacy: local WOFF2 fonts bundled, zero Google Fonts in HTML/CSP & .ts removed from associations', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.equal(/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(html), false, 'index.html must not reference Google Fonts');
    assert.ok(html.includes('href="./fonts/fonts.css"'), 'index.html must link local ./fonts/fonts.css');

    const fontsCssPath = path.join(ROOT, 'public/fonts/fonts.css');
    assert.ok(fs.existsSync(fontsCssPath), 'public/fonts/fonts.css must exist');
    const fontsCss = fs.readFileSync(fontsCssPath, 'utf8');
    assert.equal(/https?:\/\//i.test(fontsCss), false, 'fonts.css must not contain external URLs');
    assert.ok(fontsCss.includes("'Cairo'"), 'fonts.css must declare Cairo');
    assert.ok(fontsCss.includes("'JetBrains Mono'"), 'fonts.css must declare JetBrains Mono');
    assert.ok(fontsCss.includes("'Plus Jakarta Sans'"), 'fonts.css must declare Plus Jakarta Sans');

    const woffMatches = [...fontsCss.matchAll(/url\(\.\/([^)]+\.woff2)\)/g)];
    assert.ok(woffMatches.length >= 6, 'fonts.css must reference bundled local .woff2 files');
    for (const m of woffMatches) {
      assert.ok(
        fs.existsSync(path.join(ROOT, 'public/fonts', m[1])),
        `Missing bundled font file public/fonts/${m[1]}`
      );
    }

    const tauriConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/tauri.conf.json'), 'utf8'));
    const csp = tauriConf.app?.security?.csp || '';
    assert.equal(/googleapis|gstatic/i.test(csp), false, 'CSP must not allow googleapis or gstatic');

    const videoAssoc = (tauriConf.bundle?.fileAssociations || []).find((a) => a.name === 'Hamza Video File');
    assert.ok(videoAssoc, 'Hamza Video File association must exist');
    assert.equal(videoAssoc.ext.includes('ts'), false, 'ts extension must be removed from Windows file associations');
  });

  // 12. No Silent Catch Blocks in player-app.js & Updater Fail-Closed Invariants
  await runTest('Reliability & Security: zero silent catches in player-app.js & fail-closed updater/LAN checks in Rust', () => {
    const appCode = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.equal(/catch\s*\{\s*\}/.test(appCode), false, 'player-app.js must have zero empty catch {} blocks');
    assert.equal(/\.catch\(\s*\(\)\s*=>\s*\{\s*\}\s*\)/.test(appCode), false, 'player-app.js must have zero silent .catch(() => {}) blocks');
    assert.ok(appCode.includes('handleAudioSinkFallback('), 'player-app.js must handle setSinkId failures with fallback');
    assert.ok(appCode.includes('ErrorCategory.AUDIO_OUTPUT'), 'player-app.js must notify bilingual AUDIO_OUTPUT fallback errors');

    const libRs = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/src/lib.rs'), 'utf8');
    assert.ok(libRs.includes('expected_sha256: &str'), 'verify_file_integrity must require non-optional expected_sha256');
    assert.ok(libRs.includes('fn verify_file_minisign('), 'Rust updater must verify Minisign signatures');
    assert.ok(libRs.includes('fn detect_local_lan_ip() -> Result<String, String>'), 'detect_local_lan_ip must return Result and refuse 127.0.0.1 fallback');
    assert.ok(libRs.includes('NO_LAN_IP'), 'detect_local_lan_ip must return NO_LAN_IP error when offline');
  });

  // 13. UI Consistency & Desktop Auto-Resume Session Persistence
  await runTest('UI & Session Resume: 3 sidebar tabs, Media Open Recent submenu, unified Library & nativeTrackPaths persistence', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.equal(html.includes('id="tabHistoryBtn"'), false, 'History tab button must be removed from sidebar');
    assert.equal(html.includes('id="panelHistory"'), false, 'History sidebar panel must be removed');
    assert.ok(html.includes('id="mediaRecentSubmenu"'), 'Watch History must be placed in Media Open Recent submenu');
    assert.ok(html.includes('id="recentHistoryList"'), 'Recent History submenu list must exist');
    assert.ok(html.includes('lib-mode-tabs'), 'Library panel must use unified segmented mode-tabs');
    assert.ok(html.includes('id="libSortBtn"'), 'Library panel must use unified sort cycle button');
    assert.ok(html.includes('id="libMeta"'), 'Library panel header must include unified meta subtitle');

    const mem = createMemoryStorage();
    const sm = storageMod.createStorageManager(mem);
    sm.save({
      trackKey: 'ep1.mp4',
      trackName: 'ep1.mp4',
      trackFullPath: 'D:/Shows/ep1.mp4',
      nativeTrackPaths: ['D:/Shows/ep1.mp4', 'D:/Shows/ep2.mp4'],
      currentTime: 128.5,
    });
    const reloaded = sm.load();
    assert.equal(reloaded.trackFullPath, 'D:/Shows/ep1.mp4');
    assert.deepEqual(reloaded.nativeTrackPaths, ['D:/Shows/ep1.mp4', 'D:/Shows/ep2.mp4']);
  });

  await runTest('Media Library metadata UI: artist/album/year sort choices and bilingual labels are wired', () => {
    const controller = fs.readFileSync(path.join(ROOT, 'js/ui/phase3-controller.js'), 'utf8');
    for (const sort of ['artist', 'album', 'year']) {
      assert.ok(controller.includes(`libSort${sort[0].toUpperCase()} + sort.slice(1)` ) || controller.includes(`\u0027${sort}\u0027`), `Missing ${sort} library sort wiring`);
    }
    assert.ok(controller.includes("libSortArtist: 'Artist'"));
    assert.ok(controller.includes("libSortArtist: 'الفنان'"));
    assert.ok(controller.includes('if (item.artist) subParts.push(item.artist);'));
    assert.ok(controller.includes('if (item.album) subParts.push(item.album);'));
  });

  await runTest('Playlist large-queue virtualization: fixed rows, overscan, scroll-window reuse and global row indices', () => {
    const playerApp = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    const styles = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
    assert.ok(playerApp.includes("import { getVirtualRange } from '../modules/virtual-list.js'"), 'player app must use the shared virtual range helper');
    assert.ok(playerApp.includes('PLAYLIST_VIRTUAL_THRESHOLD = 200'), 'large playlists should switch to virtualization');
    assert.ok(playerApp.includes('renderPlaylist(lastRenderedVisibleQueue)'), 'scroll rendering must reuse the already-derived queue');
    assert.ok(playerApp.includes('aria-posinset') && playerApp.includes('aria-setsize'), 'virtual rows must expose their position to assistive technology');
    assert.ok(styles.includes('.playlist-list.is-virtualized .track-row'), 'virtual queue rows must use fixed dimensions');
    assert.ok(styles.includes('.playlist-virtual-spacer'), 'virtual queue must preserve off-screen scroll geometry');
  });

  await runTest('Virtual list window: clamps ranges and preserves top/bottom spacer geometry', () => {
    const small = virtualListMod.getVirtualRange(10, 0, 600, 60, 8);
    assert.deepEqual(small, { start: 0, end: 10, topPadding: 0, bottomPadding: 0 });
    const middle = virtualListMod.getVirtualRange(1000, 6000, 600, 60, 8);
    assert.equal(middle.start, 92);
    assert.equal(middle.end, 118);
    assert.equal(middle.topPadding, 5520);
    assert.equal(middle.bottomPadding, 52920);
    const clamped = virtualListMod.getVirtualRange(5, 99999, 1, 60, 1000);
    assert.equal(clamped.start, 0);
    assert.equal(clamped.end, 5);
    assert.equal(clamped.bottomPadding, 0);
  });

  // 14. Expanded Theme Studio (Dark + Light) & Release Version Sync
  await runTest('Theme Studio & Release Sync: 17 curated skins have Dark/Light CSS pairs', () => {
    assert.equal(themesCatalog.SKINS.length, 17, 'Theme Studio must contain 17 curated visual skins');
    const seenIds = new Set();
    for (const skin of themesCatalog.SKINS) {
      assert.ok(skin.id && !seenIds.has(skin.id), `Duplicate or empty skin id: ${skin.id}`);
      seenIds.add(skin.id);
      assert.ok(skin.nameEn && skin.nameAr, `Skin ${skin.id} must have EN & AR names`);
      assert.ok(skin.descEn && skin.descAr, `Skin ${skin.id} must have EN & AR descriptions`);
    }
    for (const requiredId of ['minecraft', 'lego', 'roblox', 'mario', 'retro95', 'terminal', 'cyber', 'hifi', 'glass', 'editorial', 'clay', 'winter', 'spring', 'summer', 'autumn', 'egyptian']) {
      assert.ok(seenIds.has(requiredId), `Missing expected iconic theme: ${requiredId}`);
    }

    const themesCss = fs.readFileSync(path.join(ROOT, 'css/themes.css'), 'utf8');
    assert.equal(/https?:\/\//i.test(themesCss), false, 'themes.css must not reference external URLs');
    for (const retiredId of ['cosmos', 'arcade', 'brutalist', 'blueprint', 'pebble']) {
      assert.equal(themesCatalog.isValidSkin(retiredId), false, `Retired duplicate/palette-only skin "${retiredId}" must not remain selectable`);
      // Legacy CSS tokens may remain for backward compatibility; removed IDs are not selectable.
    }
    for (const skin of themesCatalog.SKINS) {
      if (skin.id === themesCatalog.DEFAULT_SKIN) continue;
      assert.ok(
        themesCss.includes(`:root[data-skin="${skin.id}"]`),
        `themes.css missing Dark Mode tokens for skin "${skin.id}"`
      );
      assert.ok(
        themesCss.includes(`:root[data-skin="${skin.id}"][data-theme="light"]`),
        `themes.css missing Light Mode tokens for skin "${skin.id}"`
      );
    }

    const playerApp = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    for (const expectedLabel of [
      'Theme Styles (17)...',
      'Choose Theme Style (17)...',
      'أشكال الثيمات (17)...',
      'اختيار شكل الثيم (17)...',
    ]) {
      assert.ok(playerApp.includes(expectedLabel), `Theme menu count label is missing or stale: ${expectedLabel}`);
    }
    assert.equal(/(?:Theme Styles|Choose Theme Style) \(21\)/.test(playerApp), false, 'English theme commands must not advertise the retired 21-theme catalog');
    assert.equal(/(?:أشكال الثيمات|اختيار شكل الثيم) \(21\)/.test(playerApp), false, 'Arabic theme commands must not advertise the retired 21-theme catalog');

    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(html.includes('href="./css/themes.css"'), 'index.html must link ./css/themes.css');
    assert.ok(html.includes('id="themeGalleryModal"'), 'index.html must include #themeGalleryModal');
    assert.ok(html.includes('id="themeMotionToggleBtn"'), 'Theme Studio must include motion toggle');
    assert.ok(html.includes('data-cmd="open-themes"'), 'View menu must include data-cmd="open-themes"');
    assert.equal(html.includes('id="openThemesBtn"'), false, 'Topbar must not include separate #openThemesBtn icon');

    // Messaging allowlist validation for skin
    const validSync = messaging.validateTabToShellMessage(
      { type: 'aaz-sync-prefs', tabId: 'tab_1', theme: 'light', skin: 'minecraft' },
      'tab_1'
    );
    assert.equal(validSync?.skin, 'minecraft');
    const badSync = messaging.validateTabToShellMessage(
      { type: 'aaz-sync-prefs', tabId: 'tab_1', skin: 'malicious_skin' },
      'tab_1'
    );
    assert.equal(badSync?.skin, undefined);
    const validApply = messaging.validateShellToTabMessage({
      type: 'aaz-apply-prefs',
      skin: 'lego',
      theme: 'dark',
    });
    assert.equal(validApply?.skin, 'lego');

    // Release version sync across root, desktop, Tauri & Cargo manifests
    const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const deskPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/package.json'), 'utf8'));
    const tauriConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/tauri.conf.json'), 'utf8'));
    const cargoToml = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/Cargo.toml'), 'utf8');
    assert.equal(rootPkg.version, deskPkg.version, 'Root package.json and desktop/package.json versions must match');
    assert.equal(tauriConf.version, deskPkg.version, 'tauri.conf.json version must match desktop/package.json');
    assert.ok(
      cargoToml.includes(`version = "${deskPkg.version}"`),
      'Cargo.toml version must match desktop/package.json'
    );
  });

  // 15. Shortcuts v1.7.0: UNBOUND_SENTINEL override, range input allowance & unified defaults
  await runTest('Shortcuts v1.7.0: overridden binding stays unbound, range input allows shortcuts & defaults unified', () => {
    const store = storageMod.createEmptyState();
    const sm = shortcutsMod.createShortcutsManager({
      getStore: () => store,
      persist: () => {},
    });

    assert.equal(sm.getBinding('pip'), 'P');
    assert.equal(sm.getBinding('prevTrack'), 'Shift+P');
    assert.equal(sm.getBinding('nextTrack'), 'N');
    assert.equal(sm.getBinding('cast'), 'C');

    // Overriding 'M' (Mute) onto fullscreen must leave 'mute' unbound (''), NOT default 'M'
    const res = sm.setBinding('fullscreen', 'M', { allowOverride: true });
    assert.equal(res.ok, true);
    assert.equal(sm.getBinding('fullscreen'), 'M');
    assert.equal(sm.getBinding('mute'), '', 'Overridden action must remain unbound');
    assert.equal(sm.matchAction({ key: 'm', code: 'KeyM', target: { tagName: 'BODY' } }), 'fullscreen');

    // Resetting without override detects conflict with fullscreen ('M')
    const resetBlocked = sm.resetBinding('mute');
    assert.equal(resetBlocked.ok, false);
    assert.equal(resetBlocked.reason, 'conflict');
    assert.equal(resetBlocked.conflict.id, 'fullscreen');
    assert.equal(sm.getBinding('mute'), '');

    // Resetting with allowOverride restores default and unbinds conflicting action
    const resetOk = sm.resetBinding('mute', { allowOverride: true });
    assert.equal(resetOk.ok, true);
    assert.equal(sm.getBinding('mute'), 'M');
    assert.equal(sm.getBinding('fullscreen'), '');

    // Range/button/checkbox/radio inputs must NOT block playback shortcuts; text/empty inputs MUST block
    assert.equal(
      sm.matchAction({ key: ' ', code: 'Space', target: { tagName: 'INPUT', type: 'range' } }),
      'playPause'
    );
    assert.equal(
      sm.matchAction({ key: ' ', code: 'Space', target: { tagName: 'INPUT', type: 'checkbox' } }),
      'playPause'
    );
    assert.equal(
      sm.matchAction({ key: ' ', code: 'Space', target: { tagName: 'INPUT', type: 'text' } }),
      null
    );
    assert.equal(
      sm.matchAction({ key: ' ', code: 'Space', target: { tagName: 'INPUT' } }),
      null
    );
  });

  // 16. Messaging v1.7.0: aaz-window-action, aaz-taskbar-action & canPrev/canNext
  await runTest('Messaging v1.7.0: aaz-window-action clamping, aaz-taskbar-action & tab-state canPrev/canNext', () => {
    const tabState = messaging.validateTabToShellMessage(
      {
        type: 'aaz-tab-state',
        tabId: 'tab_1',
        title: 'Clip',
        isPlaying: true,
        hasMedia: true,
        canPrev: true,
        canNext: false,
        kind: 'video',
      },
      'tab_1'
    );
    assert.equal(tabState?.canPrev, true);
    assert.equal(tabState?.canNext, false);

    const miniPreset = messaging.validateTabToShellMessage(
      { type: 'aaz-window-action', tabId: 'tab_1', action: 'mini-preset', width: 9999, height: 10 },
      'tab_1'
    );
    assert.equal(miniPreset?.action, 'mini-preset');
    assert.equal(miniPreset?.width, 960);
    assert.equal(miniPreset?.height, 150);

    const invalidWinAct = messaging.validateTabToShellMessage(
      { type: 'aaz-window-action', tabId: 'tab_1', action: 'exec-cmd' },
      'tab_1'
    );
    assert.equal(invalidWinAct, null);

    const taskbarAct = messaging.validateShellToTabMessage({
      type: 'aaz-taskbar-action',
      action: 'seek-forward',
    });
    assert.deepEqual(taskbarAct, { type: 'aaz-taskbar-action', action: 'seek-forward' });
    const motionPref = messaging.validateShellToTabMessage({
      type: 'aaz-apply-prefs',
      themeMotionEnabled: false,
    });
    assert.deepEqual(motionPref, { type: 'aaz-apply-prefs', themeMotionEnabled: false });
    assert.equal(
      messaging.validateShellToTabMessage({ type: 'aaz-taskbar-action', action: 'reboot' }),
      null
    );
  });

  // 17. Mini Player Overhaul & Subtitle Hint Consistency
  await runTest('Mini Player & UI v1.7.0: SVG-only Mini Player HUD with seek/presets/controls & synced hints', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const deskPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/package.json'), 'utf8'));
    assert.ok(html.includes(`همزة v${deskPkg.version}`), 'Menu version label must match desktop/package.json');
    assert.ok(html.includes('id="miniSeekSlider"'), 'Mini Player must include #miniSeekSlider');
    assert.ok(html.includes('id="miniTimeLabel"'), 'Mini Player must include #miniTimeLabel');
    assert.ok(html.includes('id="miniSizeBtn"'), 'Mini Player must include #miniSizeBtn');
    assert.ok(html.includes('id="miniMinBtn"'), 'Mini Player must include #miniMinBtn');
    assert.ok(html.includes('id="miniCloseBtn"'), 'Mini Player must include #miniCloseBtn');
    assert.ok(html.includes('id="miniVolIcon"') && html.includes('id="miniMuteIcon"'), 'Mini Player must use SVG volume icons');

    const hudStart = html.indexOf('id="miniPlayerHud"');
    const hudEnd = html.indexOf('</aside>', hudStart);
    assert.ok(hudStart > 0 && hudEnd > hudStart, 'Mini Player HUD block must exist');
    const hudHtml = html.slice(hudStart, hudEnd);
    for (const emoji of ['📌', '⤢', '⏮', '⏭', '🔊', '🔇']) {
      assert.equal(hudHtml.includes(emoji), false, `Mini Player HUD must not contain raw emoji ${emoji}`);
    }

    assert.ok(html.includes('(-0.25s)') && html.includes('(+0.25s)'), 'Subtitle menu hints must reflect +-0.25s step');

    const stylesCss = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
    assert.ok(stylesCss.includes('html.is-mini-player.is-mini-audio'), 'CSS must support compact audio Mini Player mode');
    const themesCss = fs.readFileSync(path.join(ROOT, 'css/themes.css'), 'utf8');
    assert.ok(themesCss.includes('prefers-reduced-transparency: reduce'), 'themes.css must support prefers-reduced-transparency');
  });

  // 18. Session Clear, MediaSession & Single-Load Resume Invariants
  await runTest('Player App v1.7.0: clearSessionOnly clears native paths, MediaSession wired & no double-load', () => {
    const appCode = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(appCode.includes('delete current.trackFullPath;'), 'clearSessionOnly must delete trackFullPath');
    assert.ok(appCode.includes('delete current.nativeTrackPaths;'), 'clearSessionOnly must delete nativeTrackPaths');
    assert.ok(appCode.includes('navigator.mediaSession'), 'player-app.js must integrate navigator.mediaSession');
    assert.ok(appCode.includes("msg.type === 'aaz-taskbar-action'"), 'player-app.js must handle aaz-taskbar-action');
    assert.ok(appCode.includes('startTime:'), 'openExternalPathAtTime must pass startTime directly to avoid double-load');
    assert.ok(appCode.includes('invalidateStoreCache'), 'player-app.js must invalidate phase3 store cache on storage sync');

    const settingsCode = fs.readFileSync(path.join(ROOT, 'js/modules/settings-manager.js'), 'utf8');
    assert.ok(settingsCode.includes('WEBGL_lose_context'), 'detectHardwareAcceleration must release WebGL probe context');
    assert.ok(settingsCode.includes('cachedHwInfo'), 'detectHardwareAcceleration must memoize GPU probe');
  });

  // 19. Rust Backend v1.7.0: Taskbar Controls, Updater Replay Protection & Bounded Scanners
  await runTest('Rust Backend v1.7.0: taskbar.rs wired, replay-protected Minisign, work_area & bounded dir scan', () => {
    const taskbarPath = path.join(ROOT, 'desktop/src-tauri/src/taskbar.rs');
    assert.ok(fs.existsSync(taskbarPath), 'desktop/src-tauri/src/taskbar.rs must exist');
    const taskbarRs = fs.readFileSync(taskbarPath, 'utf8');
    assert.ok(taskbarRs.includes('ITaskbarList3'), 'taskbar.rs must implement Windows ITaskbarList3');
    assert.ok(taskbarRs.includes('BTN_SEEK_BACK') && taskbarRs.includes('BTN_SEEK_FORWARD'), 'taskbar must include seek buttons');
    assert.ok(taskbarRs.includes('TaskbarButtonCreated'), 'taskbar.rs must recover after Explorer restart');
    assert.ok(taskbarRs.includes('aaz:taskbar-action'), 'taskbar.rs must emit aaz:taskbar-action');
    assert.ok(taskbarRs.includes('DestroyIcon'), 'taskbar.rs must dispose HICON handles');

    const libRs = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/src/lib.rs'), 'utf8');
    assert.ok(libRs.includes('mod taskbar;'), 'lib.rs must declare mod taskbar');
    assert.ok(libRs.includes('aaz_taskbar_update_state'), 'lib.rs must expose aaz_taskbar_update_state');
    assert.ok(libRs.includes('attach_taskbar_controls'), 'lib.rs must attach taskbar controls on window creation');
    assert.ok(libRs.includes('validate_minisign_trusted_comment'), 'lib.rs must validate Minisign trusted comments against replay');
    assert.ok(libRs.includes('update_downloading'), 'lib.rs must guard concurrent update downloads');
    assert.ok(libRs.includes('sweep_old_update_installers'), 'lib.rs must clean up old staged update installers');
    assert.ok(libRs.includes('work_area()'), 'lib.rs must clamp window geometry to monitor work_area()');
    assert.ok(libRs.includes('MAX_DIR_SCAN_DEPTH'), 'lib.rs must bound recursive directory scan depth');
    assert.ok(libRs.includes('MAX_DIR_SCAN_ENTRIES'), 'lib.rs must bound recursive directory scan entries');
    assert.ok(libRs.includes('MAX_TEXT_FILE_BYTES'), 'lib.rs must bound playlist/subtitle text reads');
  });

  // 20. Release Workflow Fail-Closed Signing & Docs/Changelog Version Parity
  await runTest('Release & Docs v1.7.0: fail-closed release.yml signing, trusted comments & README/CHANGELOG version sync', () => {
    const deskPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/package.json'), 'utf8'));
    const releaseYml = fs.readFileSync(path.join(ROOT, '.github/workflows/release.yml'), 'utf8');
    assert.ok(releaseYml.includes('allow_unsigned_preview'), 'release.yml must gate unsigned builds behind explicit allow_unsigned_preview');
    assert.ok(releaseYml.includes('gh release create "$TAG" --target "$GITHUB_SHA" --title "همزة $TAG" --notes-file notes.md stage/*'), 'stable release title must use the corrected Arabic brand');
    assert.ok(releaseYml.includes('curated 17-theme studio'), 'fallback release notes must describe the final 17-theme catalog');
    assert.ok(releaseYml.includes('Release blocked (fail-closed)'), 'release.yml must fail closed when signing keys are missing');
    assert.ok(releaseYml.includes('aaz-player|version=$ver|file=$fileName|sha256=$fileHash'), 'release.yml must pass replay-resistant trusted comments to minisign');

    const ciYml = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
    assert.ok(ciYml.includes('npm run lint') && ciYml.includes('npm run build'), 'ci.yml must run TypeScript lint and production build');

    const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
    assert.ok(readme.includes(`v${deskPkg.version}`), `README.md badge must match v${deskPkg.version}`);

    const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
    assert.ok(changelog.includes(`## [${deskPkg.version}]`), `CHANGELOG.md must contain section ## [${deskPkg.version}]`);
  });

  // 21. F01: Atomic Storage Updates, Deleting Last Playlist & Storage-Full Safety
  await runTest('F01: atomic storage updates preserve concurrent domains, honor last-playlist delete & report quota errors', () => {
    const mem = createMemoryStorage();
    const sm = storageMod.createStorageManager(mem);
    let notifyCount = 0;
    const unsub = sm.subscribe(() => {
      notifyCount += 1;
    });

    // Simulate player saving a playlist + session + bookmark
    const r1 = sm.update({
      trackKey: 'c:/a/movie.mp4',
      currentTime: 45,
      savedPlaylists: [{ id: 'pl_1', name: 'Watchlist', trackCount: 1, trackKeys: ['c:/a/movie.mp4'] }],
      bookmarksByKey: { 'c:/a/movie.mp4': [12, 45] },
    });
    assert.equal(r1.ok, true);

    // Simulate Phase 3 domain update (history) via domain-scoped atomic persist
    let phase3Snap = sm.load();
    const hm = historyMod.createHistoryManager({
      getStore: () => {
        phase3Snap = sm.load();
        return phase3Snap;
      },
      persist: () => sm.update({ watchHistory: phase3Snap.watchHistory }),
      isRecordingEnabled: () => true,
    });
    hm.recordPlay({ title: 'Movie', name: 'movie.mp4', kind: 'video', fullPath: 'C:/A/movie.mp4' }, 45, 300);

    const afterHistory = sm.load();
    assert.equal(afterHistory.savedPlaylists.length, 1, 'History write must not wipe savedPlaylists');
    assert.equal(afterHistory.trackKey, 'c:/a/movie.mp4', 'History write must not wipe session trackKey');
    assert.equal(afterHistory.currentTime, 45, 'History write must not wipe currentTime');
    assert.deepEqual(afterHistory.bookmarksByKey['c:/a/movie.mp4'], [12, 45]);
    assert.equal(afterHistory.watchHistory.length, 1);

    // Delete last playlist, then write settings — deleted playlist must NOT resurrect
    sm.update({ savedPlaylists: [] });
    sm.update((latest) => {
      latest.playbackSettings.defaultPlaybackRate = 1.5;
    });
    const afterDelete = sm.load();
    assert.equal(afterDelete.savedPlaylists.length, 0, 'Deleted last playlist must not resurrect');
    assert.equal(afterDelete.playbackSettings.defaultPlaybackRate, 1.5);
    assert.ok(notifyCount >= 4, 'Storage subscribers should be notified on updates');
    unsub();

    // QuotaExceededError must return ok: false without throwing
    const quotaStorage = {
      getItem: (k) => mem.getItem(k),
      setItem: () => {
        const e = new Error('QuotaExceededError');
        e.name = 'QuotaExceededError';
        throw e;
      },
      removeItem: (k) => mem.removeItem(k),
    };
    const smQuota = storageMod.createStorageManager(quotaStorage);
    const failedSave = smQuota.update({ volume: 0.3 });
    assert.equal(failedSave.ok, false, 'Storage quota failure must return ok: false');
  });

  // 22. F02: Bookmarks Sanitization, Legacy Object Migration & Backup Rollback
  await runTest('F02: bookmarks preserve number[], migrate {time}[] objects, dedupe/sort & survive backup/rollback', () => {
    const mem = createMemoryStorage();
    const sm = storageMod.createStorageManager(mem);

    const sanitized = storageMod.sanitizeState({
      bookmarksByKey: {
        'c:/a/ep1.mp4': [45, 12, 12.0001, -5, NaN, Infinity, 9999999, 30.5],
        'c:/b/ep2.mp4': [{ time: 80 }, { time: 15.25 }, { time: -2 }, { label: 'bad' }],
      },
    });
    assert.deepEqual(sanitized.bookmarksByKey['c:/a/ep1.mp4'], [12, 30, 45]);
    assert.deepEqual(sanitized.bookmarksByKey['c:/b/ep2.mp4'], [15, 80]);

    sm.update({ bookmarksByKey: { 'c:/a/ep1.mp4': [12, 45] } });
    const backup = sm.exportBackupJson({ lang: 'ar', theme: 'dark' });

    // Overwrite state, then restore backup, then verify rollback recovers pre-restore state
    sm.update({ bookmarksByKey: { 'c:/a/ep1.mp4': [99] } });
    const imported = sm.importBackupJson(backup);
    assert.equal(imported.ok, true);
    assert.deepEqual(sm.load().bookmarksByKey['c:/a/ep1.mp4'], [12, 45]);

    const rolledBack = sm.rollbackLastRestore();
    assert.equal(rolledBack.ok, true);
    assert.deepEqual(sm.load().bookmarksByKey['c:/a/ep1.mp4'], [99]);
  });

  // 23. F03: Canonical Track Identity for Same-Name Files in Different Folders
  await runTest('F03: distinct files with identical basename & size keep independent canonical keys & lookup', () => {
    const k1 = trackIdMod.buildCanonicalTrackKey({ fullPath: 'C:\\FolderA\\movie.mp4', name: 'movie.mp4', size: 1024 });
    const k2 = trackIdMod.buildCanonicalTrackKey({ fullPath: 'C:/FolderB/movie.mp4', name: 'movie.mp4', size: 1024 });
    const k1Upper = trackIdMod.buildCanonicalTrackKey({ fullPath: 'c:/foldera/MOVIE.MP4', name: 'MOVIE.MP4', size: 1024 });
    assert.notEqual(k1, k2, 'Same-name files in different folders must have distinct keys');
    assert.equal(k1, k1Upper, 'Windows path normalization must be case- and slash-insensitive');

    const tracks = [
      { key: k1, name: 'movie.mp4', fullPath: 'C:\\FolderA\\movie.mp4', size: 1024 },
      { key: k2, name: 'movie.mp4', fullPath: 'C:\\FolderB\\movie.mp4', size: 1024 },
    ];
    // Deduplication must NOT collapse distinct fullPaths that share name & size
    const dedup = trackIdMod.deduplicateTracksSafely([
      tracks[0],
      tracks[1],
      { key: k1Upper, name: 'MOVIE.MP4', fullPath: 'c:/foldera/MOVIE.MP4', size: 1024 },
    ]);
    assert.equal(dedup.kept.length, 2);
    assert.equal(dedup.removed.length, 1);

    // Safe lookup must select the exact matching folder, not first basename hit
    assert.equal(trackIdMod.findTrackSafely(tracks, { key: k2 })?.fullPath, 'C:\\FolderB\\movie.mp4');
    // Ambiguous basename-only lookup must refuse to guess when 2 files share the name
    assert.equal(trackIdMod.findTrackSafely(tracks, { name: 'movie.mp4' }), null);
    // Legacy basename fallback must only apply when unambiguous (not when 2 files share name)
    assert.equal(trackIdMod.lookupLegacyKeyFallback(tracks[0], tracks), null);
    assert.equal(trackIdMod.lookupLegacyKeyFallback(tracks[0], [tracks[0]]), 'movie.mp4');
  });

  // 24. F08: Unified Subtitle Style Contract Across Tab <-> Shell
  await runTest('F08: full 14-field subtitle style survives messaging round-trip, sanitizes CSS injection & migrates legacy', () => {
    const fullStyle = {
      fontFamily: 'Cairo, sans-serif',
      fontSize: 34,
      fontWeight: '800',
      italic: true,
      textColor: '#aaffcc',
      outlineColor: '#000000',
      outlineWidth: 3,
      bgColor: '#112233',
      bgOpacity: 75,
      borderColor: '#3dc479',
      borderWidth: 2,
      borderRadius: 12,
      shadowBlur: 8,
      bottomOffset: 16,
    };
    const toShell = messaging.validateTabToShellMessage(
      { type: 'aaz-sync-prefs', tabId: 'tab_1', subtitleStyle: fullStyle },
      'tab_1'
    );
    assert.deepEqual(toShell?.subtitleStyle, fullStyle);

    const toTab = messaging.validateShellToTabMessage({
      type: 'aaz-apply-prefs',
      subtitleStyle: toShell.subtitleStyle,
    });
    assert.deepEqual(toTab?.subtitleStyle, fullStyle);

    // Legacy fields migrate cleanly
    const migrated = subtitleStyleMod.sanitizeSubtitleStyle({
      color: '#ff00aa',
      bold: true,
      bgOpacity: 0.5,
      position: 22,
    });
    assert.equal(migrated.textColor, '#ff00aa');
    assert.equal(migrated.fontWeight, '700');
    assert.equal(migrated.bgOpacity, 50);
    assert.equal(migrated.bottomOffset, 22);

    // Malicious CSS strings are rejected back to safe defaults
    const hardened = subtitleStyleMod.sanitizeSubtitleStyle({
      fontFamily: 'Arial; background: url(javascript:alert(1))',
      textColor: 'expression(alert(1))',
    });
    assert.equal(hardened.fontFamily, subtitleStyleMod.SUBTITLE_STYLE_DEFAULTS.fontFamily);
    assert.equal(hardened.textColor, subtitleStyleMod.SUBTITLE_STYLE_DEFAULTS.textColor);
  });

  // 25. F10 & F11: Playlist Paths (Windows/UNC/Unicode/Relative), Runtime URL Blocking & Strict Saved Filter
  await runTest('F10 & F11: playlist round-trip handles UNC/Unicode/special chars/relative paths, blocks blob: & enforces strict filter', () => {
    const tracks = [
      { title: 'Z Last First', fullPath: 'D:\\مسلسلات\\Show #1 & 100%\\ep 02.mp4', duration: 300 },
      { title: 'A Second', fullPath: '\\\\NAS-SERVER\\Media Share\\Film (2026)\\clip.mkv', duration: 600 },
      { title: 'Transient Blob', url: 'blob:http://tauri.localhost/abc-123', duration: 50 },
      { title: 'Transient Stream', url: 'http://aazmedia.localhost/stream?id=1', duration: 50 },
    ];
    for (const fmt of ['xspf', 'm3u8', 'pls']) {
      const exported = playlistIo.buildPlaylistExport(tracks, fmt, 'Unicode Mix');
      assert.equal(exported.skippedCount, 2, `${fmt} must skip blob: and aazmedia.localhost entries`);
      const parsed = playlistIo.parsePlaylistText(
        exported.content,
        `mix.${exported.ext}`,
        `D:/Playlists/mix.${exported.ext}`
      );
      assert.equal(parsed.length, 2, `${fmt} must preserve only durable entries`);
      assert.equal(
        parsed[0].location.replace(/\\/g, '/'),
        'D:/مسلسلات/Show #1 & 100%/ep 02.mp4',
        `${fmt} must preserve order and special chars`
      );
      assert.equal(parsed[1].location, '\\\\NAS-SERVER\\Media Share\\Film (2026)\\clip.mkv', `${fmt} must preserve UNC path`);
    }

    // Relative path resolution against playlist file path
    const relParsed = playlistIo.parsePlaylistText(
      '#EXTM3U\n../Videos/ep1.mp4\n',
      'list.m3u8',
      'D:/Media/Playlists/list.m3u8'
    );
    assert.equal(relParsed[0].location.replace(/\\/g, '/'), 'D:/Media/Videos/ep1.mp4');

    // F11: strict filter with 0 matches must return [] (never fall back to full track list)
    const filtered = playlistIo.filterTracksBySavedPlaylist(
      [
        { key: 'd:/a.mp4', name: 'a.mp4' },
        { key: 'd:/b.mp4', name: 'b.mp4' },
      ],
      ['d:/missing.mp4'],
      true
    );
    assert.deepEqual(filtered, [], 'Strict saved playlist filter must return [] when 0 tracks match');
  });

  // 26. F12 & F13: Subtitle Auto-Match Episode/Lang Guard & Carry-Safe WebVTT Timestamps
  await runTest('F12 & F13: subtitle matcher guards episodes & honors lang; VTT shift handles carry boundaries & clamps', () => {
    const track = {
      key: 'd:/shows/show.s01e01.mp4',
      name: 'Show.S01E01.mp4',
      fullPath: 'D:/Shows/Show.S01E01.mp4',
    };
    const subMap = new Map([
      ['d:/shows/show.s01e02.ar', { name: 'Show.S01E02.ar.srt', key: 's01e02_ar', fullPath: 'D:/Shows/Show.S01E02.ar.srt' }],
      ['d:/shows/show.s01e01.en', { name: 'Show.S01E01.en.srt', key: 's01e01_en', fullPath: 'D:/Shows/Show.S01E01.en.srt' }],
      ['d:/shows/show.s01e01.ar', { name: 'Show.S01E01.ar.srt', key: 's01e01_ar', fullPath: 'D:/Shows/Show.S01E01.ar.srt' }],
    ]);
    // With defaultSubtitleLang='en', must pick English S01E01
    const enPick = subMatcherMod.selectBestSubtitleCandidate(track, subMap, {
      preferredLang: 'en',
      uiLang: 'ar',
    });
    assert.equal(enPick?.key, 's01e01_en');

    // With defaultSubtitleLang='auto' and uiLang='ar', must pick Arabic S01E01
    const arPick = subMatcherMod.selectBestSubtitleCandidate(track, subMap, {
      preferredLang: 'auto',
      uiLang: 'ar',
    });
    assert.equal(arPick?.key, 's01e01_ar');

    // Episode mismatch must NEVER match S01E02 to S01E01 even if it is the only candidate
    const wrongEpMap = new Map([
      ['d:/shows/show.s01e02.ar', { name: 'Show.S01E02.ar.srt', key: 's01e02_ar', fullPath: 'D:/Shows/Show.S01E02.ar.srt' }],
    ]);
    const wrongEp = subMatcherMod.selectBestSubtitleCandidate(track, wrongEpMap, {
      preferredLang: 'ar',
      uiLang: 'ar',
    });
    assert.equal(wrongEp, null, 'Must never match subtitle from a different episode');

    // F13: Carry-safe VTT timestamps (no :60.000 or .1000)
    assert.equal(timeUtils.formatVttTimestamp(0), '00:00:00.000');
    assert.equal(timeUtils.formatVttTimestamp(0.9998), '00:00:01.000');
    assert.equal(timeUtils.formatVttTimestamp(59.9998), '00:01:00.000');
    assert.equal(timeUtils.formatVttTimestamp(3599.9998), '01:00:00.000');

    // Negative shift clamps start >= 0 and enforces end >= start + 0.05
    const shifted = timeUtils.shiftWebVtt('WEBVTT\n\n00:00:01.000 --> 00:00:01.200\nLine 1\n', -5);
    assert.ok(shifted.includes('00:00:00.000 --> 00:00:00.050'), `Unexpected shifted VTT: ${shifted}`);
  });

  // 27. F14: Reserved Combos, Canonical Modifiers, Arabic Layout & Stored Conflict Normalization
  await runTest('F14: shortcuts block reserved combos, canonicalize modifiers, support Arabic layout & heal stored conflicts', () => {
    const store = storageMod.createEmptyState();
    store.customShortcuts = { playPause: 'X', mute: 'X' };
    const sm = shortcutsMod.createShortcutsManager({
      getStore: () => store,
      persist: () => {},
    });

    // Reserved combos must be rejected
    const resW = sm.setBinding('mute', 'Ctrl+W');
    assert.equal(resW.ok, false);
    assert.equal(resW.reason, 'reserved');
    assert.equal(sm.setBinding('mute', 'Ctrl+T').reason, 'reserved');

    // Canonical modifier ordering
    assert.equal(shortcutsMod.normalizeKeyCombo('Shift+Ctrl+p'), 'Ctrl+Shift+P');
    // Stored conflicts must be healed cleanly so two actions never share the same combo
    const healed = sm.normalizeStoredConflicts();
    assert.equal(healed, true);
    assert.notEqual(sm.getBinding('playPause'), sm.getBinding('mute'));

    // Arabic keyboard layout KeyM maps via physical code to default Mute ('M')
    sm.resetAll();
    assert.equal(
      sm.matchAction({ key: 'ة', code: 'KeyM', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, target: { tagName: 'BODY' } }),
      'mute',
      'Arabic keyboard layout KeyM must trigger mute'
    );
  });

  // 28. Android Phase 1: Architecture Record, Rust/Tauri Portability, CI Job & Gitignore Invariants
  await runTest('Android Phase 1 (R2, R4-R8, R28): arch record, Cargo cfg gating, minSdk 24, media_core.rs & Android CI job', () => {
    assert.ok(fs.existsSync(path.join(ROOT, 'docs/android-architecture.md')), 'docs/android-architecture.md must exist');
    assert.ok(fs.existsSync(path.join(ROOT, 'desktop/src-tauri/src/media_core.rs')), 'media_core.rs must exist');

    const cargoToml = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/Cargo.toml'), 'utf8');
    assert.ok(
      cargoToml.includes('[target.\'cfg(not(target_os = "android"))\'.dependencies]'),
      'Cargo.toml must gate desktop-only crates behind cfg(not(target_os = "android"))'
    );
    const androidGateIdx = cargoToml.indexOf('[target.\'cfg(not(target_os = "android"))\'.dependencies]');
    assert.ok(cargoToml.indexOf('rfd =') > androidGateIdx, 'rfd must be gated out on Android');
    assert.ok(
      cargoToml.indexOf('tauri-plugin-single-instance =') > androidGateIdx,
      'tauri-plugin-single-instance must be gated out on Android'
    );

    const tauriConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/tauri.conf.json'), 'utf8'));
    assert.equal(tauriConf.identifier, 'com.aaz.player');
    assert.equal(tauriConf.bundle?.android?.minSdkVersion, 24);

    const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
    assert.ok(gitignore.includes('keystore.properties'), '.gitignore must exclude keystore.properties');
    assert.ok(gitignore.includes('local.properties'), '.gitignore must exclude local.properties');

    const ciYml = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
    assert.ok(ciYml.includes('android-debug-build:'), 'ci.yml must include android-debug-build job');
    assert.ok(
      ciYml.includes('tauri android build --apk --target aarch64'),
      'ci.yml must build lightweight stripped Android ARM64 release APK'
    );
    assert.ok(ciYml.includes('node scripts/configure-android.cjs'), 'ci.yml must run configure-android.cjs');
    assert.ok(ciYml.includes('apksigner" sign'), 'ci.yml must sign preview APK with apksigner');

    const libRs = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/src/lib.rs'), 'utf8');
    assert.ok(libRs.includes('mod media_core;'), 'lib.rs must wire platform-neutral media_core');
    assert.ok(libRs.includes('aaz_get_platform_info'), 'lib.rs must expose aaz_get_platform_info');
  });

  // 29. Android Phase 1 (R10): MediaRef & Collision-Free SAF/MediaStore Track Identity
  await runTest('Android Phase 1 (R10): MediaRef & track-identity preserve contentUri/mediaStoreUri without path mangling', () => {
    const uriA = 'content://com.android.externalstorage.documents/document/primary%3AFolderA%2Fmovie.mp4';
    const uriB = 'content://com.android.externalstorage.documents/document/primary%3AFolderB%2Fmovie.mp4';
    const msUri = 'content://media/external/video/media/42';

    const refA = mediaRefMod.createMediaRef({ value: uriA, displayName: 'movie.mp4', size: 2048 });
    const refB = mediaRefMod.createMediaRef({ value: uriB, displayName: 'movie.mp4', size: 2048 });
    const refMs = mediaRefMod.createMediaRef({ value: msUri, displayName: 'clip.mp4' });

    assert.equal(refA.kind, 'contentUri');
    assert.equal(refMs.kind, 'mediaStoreUri');

    const keyA = trackIdMod.buildCanonicalTrackKey({ mediaRef: refA });
    const keyB = trackIdMod.buildCanonicalTrackKey({ mediaRef: refB });
    const keyMs = trackIdMod.buildCanonicalTrackKey({ mediaRef: refMs });

    assert.equal(keyA, `uri:${uriA}`);
    assert.notEqual(keyA, keyB, 'Distinct SAF content URIs with identical filename must have distinct keys');
    assert.equal(keyMs, `ms:${msUri}`);

    const tracks = [
      { key: keyA, name: 'movie.mp4', mediaRef: refA, fullPath: uriA },
      { key: keyB, name: 'movie.mp4', mediaRef: refB, fullPath: uriB },
    ];
    assert.equal(trackIdMod.findTrackSafely(tracks, { mediaRef: refB })?.key, keyB);
    assert.equal(trackIdMod.deduplicateTracksSafely(tracks).kept.length, 2);
  });

  // 30. Android Phase 1 (R6, R17): Desktop Bridge Platform Detection & Capability Gating
  await runTest('Android Phase 1 (R6, R17): desktop-bridge detects Android UA and gates desktop-only capabilities', () => {
    const androidWin = {
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36' },
      __TAURI__: {
        core: { invoke: async () => ({}) },
        event: { listen: async () => () => {} },
      },
    };
    const bridge = desktopBridgeMod.attachDesktopBridge(androidWin);
    assert.equal(bridge.isAndroid, true);
    assert.equal(bridge.isDesktop, false);
    assert.equal(bridge.capabilities.windowing, false);
    assert.equal(bridge.capabilities.taskbar, false);
    assert.equal(bridge.capabilities.setSinkId, false);
    assert.equal(bridge.capabilities.directoryPicker, false);
    assert.equal(bridge.capabilities.safPicker, true);
    assert.equal(bridge.capabilities.touchGestures, true);
    assert.equal(bridge.capabilities.nativeMedia3, true);
    assert.equal(typeof bridge.native.load, 'function', 'Android playback goes through the typed Media3 bridge');
    assert.equal(bridge.playerLoad, undefined, 'the retired invoke-based player commands must not come back');

    const winCaps = desktopBridgeMod.buildPlatformCapabilities(false);
    assert.equal(winCaps.windowing, true);
    assert.equal(winCaps.setSinkId, true);
  });

  // 31. Android Phase 1 (R20-R22): Mobile Gestures, Touch-Slop, Screen Lock & Back Stack
  await runTest('Android Phase 1 (R20-R22): touch-slop, double-tap seek, edge brightness/volume, lock & back stack', () => {
    assert.equal(mobileGesturesMod.decideGestureAxis(5, 6), 'none');
    assert.equal(mobileGesturesMod.decideGestureAxis(4, 30), 'vertical');
    assert.equal(mobileGesturesMod.decideGestureAxis(32, 5), 'horizontal');

    const events = [];
    const ctrl = mobileGesturesMod.createMobileGestureController({
      onSeekDelta: (d) => events.push(['seek', d]),
      onTogglePlay: () => events.push(['play']),
      onBrightnessChange: (b) => events.push(['brightness', b]),
      onVolumeChange: (v, sys) => events.push(['volume', v, sys]),
      onCloseTopModal: () => events.push(['close-modal']),
      onExitFullscreenOrPip: () => events.push(['exit-fs']),
      onNavigateBack: () => events.push(['nav-back']),
      onConfirmExit: () => events.push(['confirm-exit']),
    });

    // Double-tap left (-10s), right (+10s), center (play/pause)
    assert.equal(ctrl.handleTap(0.15, 100).action, 'single-tap');
    assert.equal(ctrl.handleTap(0.15, 250).deltaSeconds, -10);
    ctrl.handleTap(0.85, 500);
    assert.equal(ctrl.handleTap(0.85, 620).deltaSeconds, 10);
    ctrl.handleTap(0.5, 900);
    assert.equal(ctrl.handleTap(0.5, 1050).action, 'toggle-play');

    // Edge vertical swipes: left = brightness, right = player volume / system stream
    const bRes = ctrl.handleVerticalSwipe({ relativeXRatio: 0.1, deltaY: -60, stageHeight: 400 });
    assert.equal(bRes.action, 'brightness');
    assert.ok(bRes.value > 0.7);
    ctrl.setVolumeMode('system');
    const vRes = ctrl.handleVerticalSwipe({ relativeXRatio: 0.9, deltaY: 60, stageHeight: 400, currentVolume: 0.8 });
    assert.equal(vRes.action, 'volume');
    assert.equal(vRes.mode, 'system');
    assert.ok(vRes.value < 0.8);

    // Screen lock blocks taps & swipes until unlocked
    ctrl.toggleLock();
    assert.equal(ctrl.isLocked(), true);
    assert.equal(ctrl.handleTap(0.5, 1500).action, 'blocked-locked');
    assert.equal(ctrl.handleVerticalSwipe({ relativeXRatio: 0.1, deltaY: -40 }).action, 'blocked-locked');
    ctrl.toggleLock();
    assert.equal(ctrl.isLocked(), false);

    // Back-button priority stack (R22)
    assert.equal(ctrl.handleBackAction({ hasOpenModal: true, isFullscreen: true, isPlaying: true }), 'closed-modal');
    assert.equal(ctrl.handleBackAction({ isFullscreen: true, isPlaying: true }), 'exited-fullscreen');
    assert.equal(ctrl.handleBackAction({ hasInternalBackView: true, isPlaying: true }), 'navigated-back');
    assert.equal(ctrl.handleBackAction({ isPlaying: true }), 'confirm-exit');
    assert.equal(ctrl.handleBackAction({ isPlaying: false }), 'allow-exit');
  });

  // 32. Android Phase 2: Native Kotlin Core, Adaptive Icon, Mobile Shell & MediaStore Bridge
  await runTest('Android Phase 2: Kotlin SAF/MediaStore/Range core, vector adaptive icon, mobile DOM & bridge routing', async () => {
    const nativeDir = path.join(ROOT, 'desktop/android-native');
    for (const file of ['AazContentServer.kt', 'AazMediaHelper.kt', 'MainActivity.kt']) {
      assert.ok(fs.existsSync(path.join(nativeDir, file)), `Missing desktop/android-native/${file}`);
    }
    const serverKt = fs.readFileSync(path.join(nativeDir, 'AazContentServer.kt'), 'utf8');
    assert.ok(serverKt.includes('127.0.0.1'), 'AazContentServer must bind strictly to loopback 127.0.0.1');
    assert.ok(serverKt.includes('206 Partial Content'), 'AazContentServer must support HTTP Range 206 streaming');
    assert.ok(serverKt.includes('ThreadPoolExecutor'), 'AazContentServer must use a bounded worker pool');
    assert.ok(serverKt.includes('ArrayBlockingQueue(32)'), 'AazContentServer must bound queued client requests');
    assert.ok(serverKt.includes('RejectedExecutionException'), 'AazContentServer must close clients rejected by the bounded pool');
    assert.ok(!serverKt.includes('newCachedThreadPool'), 'AazContentServer must not create an unbounded worker pool');
    assert.ok(serverKt.includes('socket.isClosed'), 'AazContentServer accept loop must not revive after a stop/start race');
    const mediaHelperKt = fs.readFileSync(path.join(nativeDir, 'AazMediaHelper.kt'), 'utf8');
    assert.ok(mediaHelperKt.includes('MAX_SNAPSHOT_BYTES = 32 * 1024 * 1024'), 'Android snapshot decoding must have a strict memory cap');
    assert.ok(mediaHelperKt.includes('PNG_SIGNATURE'), 'Android snapshot saving must validate PNG content');
    assert.ok(mediaHelperKt.includes('p{L}') && mediaHelperKt.includes('همزة-snapshot.png'), 'Android snapshot filenames must preserve the Arabic brand in Unicode-safe filenames');
    const castHelperKt = fs.readFileSync(path.join(nativeDir, 'AazCastHelper.kt'), 'utf8');
    assert.ok(!castHelperKt.includes('a == 169 && b == 254'), 'Android DLNA SSRF guard must block link-local metadata addresses');
    assert.ok(castHelperKt.includes('mediaUri.scheme == "content"') && castHelperKt.includes('openAssetFileDescriptor(mediaUri'), 'Android LAN casting must require an app-readable SAF/MediaStore URI');
    assert.ok(!castHelperKt.includes('File(path)'), 'Android LAN casting must never stream arbitrary filesystem paths');
    assert.ok(castHelperKt.includes('subtitleVtt.length <= 2 * 1024 * 1024'), 'Android LAN casting must cap subtitle payload size');
    const mainActivityKt = fs.readFileSync(path.join(nativeDir, 'MainActivity.kt'), 'utf8');
    assert.ok(mainActivityKt.includes('allowFileAccess = false') && mainActivityKt.includes('allowContentAccess = false'), 'Android WebView must not expose direct file/content URI access');
    assert.ok(mainActivityKt.includes('MIXED_CONTENT_NEVER_ALLOW') && mainActivityKt.includes('safeBrowsingEnabled = true'), 'Android WebView must block mixed content and enable Safe Browsing');
    assert.ok(mainActivityKt.includes('isValidCallbackId') && mainActivityKt.includes('callbackId.length in 1..80'), 'Android JavaScript bridge callback IDs must be validated');
    assert.ok(mainActivityKt.includes('isSafeContentUri') && mainActivityKt.includes('uri.authority.isNullOrBlank()'), 'Android JavaScript bridge must validate content URI schemes and authorities');
    assert.ok(mainActivityKt.includes('pathsJson.length > 256 * 1024') && mainActivityKt.includes('arr.length() > 500'), 'Android JavaScript bridge must bound imported URI lists');
    assert.ok(mainActivityKt.includes('content.length > 8 * 1024 * 1024') && mainActivityKt.includes('argsJson.length > 64 * 1024'), 'Android JavaScript bridge must bound exported text and native JSON arguments');


    assert.ok(mediaHelperKt.includes('openOutputStream(uri)') && mediaHelperKt.includes('pendingUri?.let'), 'failed MediaStore writes must not be reported as successful or leave pending rows');


    const configScript = fs.readFileSync(path.join(ROOT, 'desktop/scripts/configure-android.cjs'), 'utf8');
    assert.ok(configScript.includes('ic_launcher_foreground.xml'), 'configure-android.cjs must install vector adaptive icon foreground');
    assert.ok(configScript.includes('isMinifyEnabled = true'), 'configure-android.cjs must enable R8 minification for lightweight APK');
    assert.ok(!configScript.includes('MANAGE_EXTERNAL_STORAGE'), 'configure-android.cjs must never request MANAGE_EXTERNAL_STORAGE (D7)');

    const tauriConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/tauri.conf.json'), 'utf8'));
    const csp = tauriConf.app?.security?.csp || '';
    assert.ok(csp.includes('http://127.0.0.1:*'), 'CSP must permit loopback Android content server media streaming');

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('id="mobileBottomNav"'), 'index.html must include #mobileBottomNav');
    assert.ok(indexHtml.includes('id="mobileMiniNowBar"'), 'index.html must include #mobileMiniNowBar');
    assert.ok(indexHtml.includes('id="libScanDeviceBtn"'), 'index.html must include #libScanDeviceBtn');

    // Verify Android native bridge callback routing without Tauri desktop invoke
    const calls = [];
    const fakeAndroidWin = {
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36' },
      AAZAndroid: {
        isAvailable: () => true,
        scanDeviceMedia(cbId) {
          calls.push('scanDeviceMedia');
          fakeAndroidWin.__aazResolveAndroidCallback(cbId, {
            permissionDenied: false,
            folders: [{ folderPath: 'mediastore://Music', folderName: 'Music', entries: [] }],
          });
        },
        saveTextFile(cbId, fileName) {
          calls.push(`saveTextFile:${fileName}`);
          fakeAndroidWin.__aazResolveAndroidCallback(cbId, { saved: true });
        },
        enterPictureInPicture() {
          calls.push('enterPictureInPicture');
          return true;
        },
      },
      __TAURI__: {
        core: { invoke: async () => ({}) },
        event: { listen: async () => () => {} },
      },
    };
    const bridge = desktopBridgeMod.attachDesktopBridge(fakeAndroidWin);
    assert.equal(bridge.isAndroid, true);
    assert.equal(bridge.capabilities.mediaStoreScan, true);
    const scanRes = await bridge.scanDeviceMedia();
    assert.equal(scanRes.folders.length, 1);
    const saveRes = await bridge.saveTextFile('test.m3u8', '#EXTM3U', 'audio/x-mpegurl');
    assert.equal(saveRes.saved, true);
    assert.equal(await bridge.enterPictureInPicture(), true);
    assert.deepEqual(calls, ['scanDeviceMedia', 'saveTextFile:test.m3u8', 'enterPictureInPicture']);
  });

  // 33. Phase 3: Foreground Service, VLC Sensor Rotation + Lock, Hold-to-2x Boost, & 100x Speed Shortcuts
  await runTest('Phase 3: Foreground playback service, VLC sensor orientation lock, Hold-to-2x boost & 100x speed shortcuts', async () => {
    const nativeDir = path.join(ROOT, 'desktop/android-native');
    const svcPath = path.join(nativeDir, 'AazPlaybackService.kt');
    assert.ok(fs.existsSync(svcPath), 'Missing desktop/android-native/AazPlaybackService.kt');
    const svcKt = fs.readFileSync(svcPath, 'utf8');
    assert.ok(svcKt.includes('FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK'), 'AazPlaybackService must declare mediaPlayback FGS type');
    assert.ok(svcKt.includes('Notification.MediaStyle'), 'AazPlaybackService must build MediaStyle notification');
    assert.ok(svcKt.includes('ACTION_AUDIO_BECOMING_NOISY'), 'AazPlaybackService must pause on headphone disconnect');
    assert.ok(svcKt.includes('PARTIAL_WAKE_LOCK'), 'AazPlaybackService must hold partial WakeLock while playing');

    const mainKt = fs.readFileSync(path.join(nativeDir, 'MainActivity.kt'), 'utf8');
    assert.ok(mainKt.includes('OrientationEventListener'), 'MainActivity must force sensor rotation via OrientationEventListener');
    assert.ok(mainKt.includes('fun toggleOrientationLock()'), 'MainActivity must expose toggleOrientationLock()');
    assert.ok(mainKt.includes('fun rotateScreenNow()'), 'MainActivity must expose rotateScreenNow()');
    assert.ok(mainKt.includes('fun setVideoMode('), 'MainActivity must expose setVideoMode()');
    assert.ok(mainKt.includes('override fun onUserLeaveHint()'), 'MainActivity must support auto-PiP on user leave');

    const cfgScript = fs.readFileSync(path.join(ROOT, 'desktop/scripts/configure-android.cjs'), 'utf8');
    assert.ok(cfgScript.includes('AazPlaybackService.kt'), 'configure-android.cjs must copy AazPlaybackService.kt');
    assert.ok(cfgScript.includes('FOREGROUND_SERVICE_MEDIA_PLAYBACK'), 'configure-android.cjs must add FOREGROUND_SERVICE_MEDIA_PLAYBACK');
    assert.ok(cfgScript.includes('android:name=".AazPlaybackService"'), 'configure-android.cjs must register AazPlaybackService in manifest');

    // Verify keyboard speed shortcuts (Arabic/English physical codes + Shift+= '+' normalization)
    const shortcutsMod = await import('../js/modules/shortcuts-manager.js');
    assert.equal(shortcutsMod.normalizeKeyCombo({ key: 'د', code: 'BracketRight' }), ']', 'Arabic د (BracketRight) must normalize to ]');
    assert.equal(shortcutsMod.normalizeKeyCombo({ key: 'ج', code: 'BracketLeft' }), '[', 'Arabic ج (BracketLeft) must normalize to [');
    assert.equal(shortcutsMod.normalizeKeyCombo({ key: '+', code: 'Equal', shiftKey: true }), '=', 'Shift+= (+) must normalize to =');
    assert.equal(shortcutsMod.normalizeKeyCombo({ key: '+', code: 'NumpadAdd' }), '=', 'NumpadAdd must normalize to =');
    assert.equal(shortcutsMod.normalizeKeyCombo({ key: '-', code: 'Minus' }), '-', 'Minus must normalize to -');

    const mgr = shortcutsMod.createShortcutsManager({ getStore: () => ({}), persist: () => true });
    assert.equal(mgr.matchAction({ key: 'د', code: 'BracketRight', target: {} }), 'speedFineUp');
    assert.equal(mgr.matchAction({ key: 'ج', code: 'BracketLeft', target: {} }), 'speedFineDown');
    assert.equal(mgr.matchAction({ key: '+', code: 'Equal', shiftKey: true, target: {} }), 'speedCoarseUp');
    assert.equal(mgr.matchAction({ key: '-', code: 'Minus', target: {} }), 'speedCoarseDown');

    // Verify player-app, index.html, and CSS wiring
    const appJs = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(appJs.includes('MAX_KEYBOARD_PLAYBACK_RATE = 100'), 'player-app.js must allow keyboard speed up to 100x');
    assert.ok(appJs.includes('function tickTurboSpeedLoop'), 'player-app.js must include turbo loop for rates > 16x');
    assert.ok(appJs.includes("startSpeedBoost('mouse')"), 'player-app.js must support desktop mouse hold-to-2x');
    assert.ok(appJs.includes("startSpeedBoost('space')"), 'player-app.js must support desktop Spacebar hold-to-2x');
    assert.ok(appJs.includes("startSpeedBoost('touch')"), 'player-app.js must support Android touch hold-to-2x');
    assert.ok(appJs.includes('toggleOrientationLock'), 'player-app.js must wire Android orientation lock button');

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('id="speedBoostBadge"'), 'index.html must include #speedBoostBadge');
    assert.ok(indexHtml.includes('id="rotateVideoBtn"'), 'index.html must include #rotateVideoBtn');
    assert.ok(indexHtml.includes('id="orientLockBtn"'), 'index.html must include #orientLockBtn');
    assert.ok(indexHtml.includes('id="fsOrientLockBtn"'), 'index.html must include #fsOrientLockBtn');
    assert.ok(indexHtml.includes('id="mobileStageCta"'), 'index.html must include #mobileStageCta');

    // Verify desktop-bridge exposes Phase 3 orientation & PiP methods
    const bridgeCalls = [];
    let orientCb = null;
    const fakeWin3 = {
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36' },
      AAZAndroid: {
        isAvailable: () => true,
        setVideoMode(active) { bridgeCalls.push(`videoMode:${active}`); },
        toggleOrientationLock() { bridgeCalls.push('toggleLock'); return true; },
        rotateScreenNow() { bridgeCalls.push('rotateNow'); return true; },
      },
      __TAURI__: { core: { invoke: async () => ({}) }, event: { listen: async () => () => {} } },
    };
    const b3 = desktopBridgeMod.attachDesktopBridge(fakeWin3);
    assert.equal(b3.capabilities.foregroundPlayback, true);
    assert.equal(b3.capabilities.sensorRotation, true);
    await b3.onOrientationChange((p) => { orientCb = p; });
    fakeWin3.__aazOnAndroidEvent('orientation-change', { locked: true, landscape: true });
    assert.deepEqual(orientCb, { locked: true, landscape: true });
    await b3.setVideoMode(true);
    assert.equal(await b3.toggleOrientationLock(), true);
    assert.equal(await b3.rotateScreenNow(), true);
    assert.deepEqual(bridgeCalls, ['videoMode:true', 'toggleLock', 'rotateNow']);
  });

  // 34. Phase 4: All 21 Themes System Bar Sync, LAN/DLNA Cast, Direct Signed APK Updater, & Release CI
  await runTest('Phase 4: 17-theme system bar sync, Android LAN/DLNA Cast, fail-closed APK self-updater & release CI', async () => {
    const nativeDir = path.join(ROOT, 'desktop/android-native');
    const castKtPath = path.join(nativeDir, 'AazCastHelper.kt');
    const updaterKtPath = path.join(nativeDir, 'AazUpdater.kt');
    assert.ok(fs.existsSync(castKtPath), 'Missing desktop/android-native/AazCastHelper.kt');
    assert.ok(fs.existsSync(updaterKtPath), 'Missing desktop/android-native/AazUpdater.kt');

    const castKt = fs.readFileSync(castKtPath, 'utf8');
    assert.ok(castKt.includes('createMulticastLock'), 'AazCastHelper must acquire WifiManager.MulticastLock');
    assert.ok(castKt.includes('multicastLock.release()'), 'AazCastHelper must release MulticastLock in finally');
    assert.ok(castKt.includes('isPrivateLanIp'), 'AazCastHelper must enforce RFC1918/link-local SSRF guard');
    assert.ok(castKt.includes('206 Partial Content'), 'AazCastHelper must stream LAN media with HTTP Range 206');
    assert.ok(castKt.includes('/receiver'), 'AazCastHelper must host Wi-Fi HTML5 /receiver page');
    assert.ok(castKt.includes('SetAVTransportURI'), 'AazCastHelper must send UPnP AVTransport SetAVTransportURI SOAP');

    const updaterKt = fs.readFileSync(updaterKtPath, 'utf8');
    assert.ok(updaterKt.includes('HttpsURLConnection'), 'AazUpdater must enforce HTTPS-only connections');
    assert.ok(updaterKt.includes('api.github.com'), 'AazUpdater must target GitHub Releases API allowlist');
    assert.ok(updaterKt.includes('SHA-256'), 'AazUpdater must verify APK SHA-256 checksum fail-closed');
    assert.ok(updaterKt.includes('FileProvider.getUriForFile'), 'AazUpdater must install APK via FileProvider');
    assert.ok(updaterKt.includes('canRequestPackageInstalls'), 'AazUpdater must handle API 26+ unknown-apps permission gate');

    const mainKt = fs.readFileSync(path.join(nativeDir, 'MainActivity.kt'), 'utf8');
    assert.ok(mainKt.includes('fun setSystemBarStyle('), 'MainActivity must expose setSystemBarStyle() for all 17 themes');
    assert.ok(mainKt.includes('fun castDiscoverDevices('), 'MainActivity must expose castDiscoverDevices()');
    assert.ok(mainKt.includes('fun castStartServer('), 'MainActivity must expose castStartServer()');
    assert.ok(mainKt.includes('fun checkForUpdates('), 'MainActivity must expose checkForUpdates()');
    assert.ok(mainKt.includes('fun downloadUpdate('), 'MainActivity must expose downloadUpdate()');
    assert.ok(mainKt.includes('fun installUpdate('), 'MainActivity must expose installUpdate()');

    const cfgScript = fs.readFileSync(path.join(ROOT, 'desktop/scripts/configure-android.cjs'), 'utf8');
    assert.ok(cfgScript.includes('AazCastHelper.kt'), 'configure-android.cjs must copy AazCastHelper.kt');
    assert.ok(cfgScript.includes('AazUpdater.kt'), 'configure-android.cjs must copy AazUpdater.kt');
    assert.ok(cfgScript.includes('file_paths.xml'), 'configure-android.cjs must write FileProvider file_paths.xml');
    assert.ok(cfgScript.includes('androidx.core.content.FileProvider'), 'configure-android.cjs must register FileProvider');
    assert.ok(cfgScript.includes('aaz_config.xml'), 'configure-android.cjs must write aaz_github_repo config');
    assert.ok(cfgScript.includes('CHANGE_WIFI_MULTICAST_STATE'), 'configure-android.cjs must declare CHANGE_WIFI_MULTICAST_STATE');
    assert.ok(cfgScript.includes('REQUEST_INSTALL_PACKAGES'), 'configure-android.cjs must declare REQUEST_INSTALL_PACKAGES');
    assert.ok(!cfgScript.includes('MANAGE_EXTERNAL_STORAGE'), 'configure-android.cjs must NEVER request MANAGE_EXTERNAL_STORAGE (R47)');

    const stylesCss = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
    assert.ok(!stylesCss.includes('html.is-android #videoCastBtn'), 'Cast button must be re-enabled on Android in Phase 4');
    assert.ok(stylesCss.includes('html.is-android .modal-card::before'), 'Mobile modals must include native bottom-sheet drag handle');

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('id="openThemesQuickBtn"'), 'index.html must include mobile Theme Studio quick button');
    assert.ok(indexHtml.includes('id="setCheckUpdatesBtn"'), 'index.html must include Settings Check-for-Updates button');
    assert.ok(indexHtml.includes('id="castWindowsBtn" data-desktop-only="true"'), 'Windows Miracast button must be hidden on Android');

    const appJs = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(appJs.includes('function syncAndroidSystemBars()'), 'player-app.js must sync Android status/nav bars on theme/skin change');

    const releaseYml = fs.readFileSync(path.join(ROOT, '.github/workflows/release.yml'), 'utf8');
    assert.ok(releaseYml.includes('build-android:'), 'release.yml must include build-android release job');
    assert.ok(releaseYml.includes('ANDROID_KEYSTORE_BASE64'), 'release.yml must support signed release keystore');
    assert.ok(releaseYml.includes('Hamza-Android-arm64-'), 'release.yml must publish named ARM64 APK & .sha256');

    // Verify desktop-bridge Phase 4 Android routing (system bars, cast, updater + error propagation)
    const p4Calls = [];
    let updateEvt = null;
    const fakeWin4 = {
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36' },
      AAZAndroid: {
        isAvailable: () => true,
        getAppVersion: () => '1.7.0',
        setSystemBarStyle(hex, isLight) { p4Calls.push(`bars:${hex}:${isLight}`); },
        castDiscoverDevices(cbId) {
          p4Calls.push('discover');
          fakeWin4.__aazResolveAndroidCallback(cbId, [{ id: 'tv1', name: 'Living Room TV', controlUrl: 'http://192.168.1.50:8080/ctrl' }]);
        },
        castStartServer(cbId, mediaPath) {
          p4Calls.push(`start:${mediaPath}`);
          fakeWin4.__aazResolveAndroidCallback(cbId, {
            mediaUrl: 'http://192.168.1.10:45000/media?token=abc',
            receiverUrl: 'http://192.168.1.10:45000/receiver?token=abc',
          });
        },
        castStopServer() { p4Calls.push('stop'); },
        castToDlna(cbId) {
          p4Calls.push('dlna');
          fakeWin4.__aazResolveAndroidCallback(cbId, { ok: true });
        },
        castDlnaControl(cbId, _url, action) {
          p4Calls.push(`ctrl:${action}`);
          fakeWin4.__aazResolveAndroidCallback(cbId, { ok: true });
        },
        checkForUpdates(cbId) {
          p4Calls.push('checkUpdates');
          fakeWin4.__aazResolveAndroidCallback(cbId, { status: 'available', version: '1.8.0' });
        },
        downloadUpdate(cbId) {
          p4Calls.push('downloadUpdate');
          fakeWin4.__aazResolveAndroidCallback(cbId, { __aazError: 'SHA-256 mismatch' });
        },
      },
      __TAURI__: { core: { invoke: async () => ({}) }, event: { listen: async () => () => {} } },
    };
    const b4 = desktopBridgeMod.attachDesktopBridge(fakeWin4);
    assert.equal(b4.capabilities.lanCast, true);
    assert.equal(b4.capabilities.directApkUpdater, true);
    assert.equal(b4.capabilities.dynamicSystemBars, true);
    assert.equal(b4.capabilities.allThemes16, true);
    assert.equal(await b4.getAppVersion(), '1.7.0');
    await b4.setSystemBarStyle('#f2f7f3', true);
    const devs = await b4.castDiscoverDevices();
    assert.equal(devs.length, 1);
    const srv = await b4.castStartServer('content://media/1', 'Movie', '');
    assert.ok(srv.receiverUrl.includes('/receiver?token='));
    await b4.castToDlna(devs[0].controlUrl, srv.mediaUrl, 'Movie', 'video/mp4');
    await b4.castDlnaControl(devs[0].controlUrl, 'pause');
    await b4.castStopServer();
    await b4.onUpdateStatus((p) => { updateEvt = p; });
    fakeWin4.__aazOnAndroidEvent('update-status', { status: 'downloading', percent: 55 });
    assert.deepEqual(updateEvt, { status: 'downloading', percent: 55 });
    const chk = await b4.checkForUpdates();
    assert.equal(chk.version, '1.8.0');
    await assert.rejects(() => b4.downloadUpdate(), /SHA-256 mismatch/);
    assert.deepEqual(p4Calls, [
      'bars:#f2f7f3:true',
      'discover',
      'start:content://media/1',
      'dlna',
      'ctrl:pause',
      'stop',
      'checkUpdates',
      'downloadUpdate',
    ]);
  });

  // 35. Hold-to-Speed pins at exactly 2.0x (behavioral, all triggers + cancellation rules)
  await runTest('Hold-to-2x: exact 2.0x pin from any base, per-source restore & all cancellation rules', async () => {
    const { createSpeedBoostController, SPEED_BOOST_PIN_RATE } = await import('../js/modules/speed-boost.js');
    assert.equal(SPEED_BOOST_PIN_RATE, 2, 'pin rate must be exactly 2.0x');

    const makeRig = (initialBase) => {
      let base = initialBase;
      const applied = [];
      const events = [];
      const ctrl = createSpeedBoostController({
        getBaseRate: () => base,
        applyRate: (r) => applied.push(r),
        onChange: (snap) => events.push(snap),
      });
      return { ctrl, applied, events, setBase: (v) => { base = v; }, getBase: () => base };
    };

    // Pin from every base: 1.0, 1.5, 2.0, 3.0 and 100x turbo all go to EXACTLY 2.0x
    for (const baseRate of [1, 1.5, 2, 3, 100]) {
      for (const source of ['touch', 'mouse', 'space']) {
        const rig = makeRig(baseRate);
        assert.equal(rig.ctrl.start(source), true, `start must succeed from base ${baseRate}`);
        assert.equal(rig.ctrl.state.boostedRate, 2, `boosted must be exactly 2.0x from base ${baseRate}`);
        assert.deepEqual(rig.applied, [2], `must apply exactly 2.0x from base ${baseRate} via ${source}`);
        assert.equal(rig.ctrl.stop(source), true);
        assert.deepEqual(rig.applied, [2, baseRate], `release must restore exact base ${baseRate}`);
        assert.equal(rig.ctrl.state.active, false);
      }
    }

    // Same-source re-press is a no-op; cross-source cannot corrupt the stored base rate
    {
      const rig = makeRig(1.5);
      rig.ctrl.start('touch');
      assert.equal(rig.ctrl.start('touch'), true, 'same-source re-press is a no-op');
      assert.equal(rig.ctrl.state.baseRate, 1.5);
      assert.equal(rig.ctrl.start('mouse'), false, 'cross-source press is refused while active');
      assert.equal(rig.ctrl.state.baseRate, 1.5, 'stored base rate must survive the cross-source press');
      assert.equal(rig.ctrl.state.source, 'touch');
      assert.equal(rig.ctrl.stop('mouse'), false, 'wrong source cannot stop the boost');
      assert.equal(rig.ctrl.state.active, true);
      rig.ctrl.stop('touch');
      assert.deepEqual(rig.applied, [2, 1.5]);
    }

    // Cancellation paths (blur/background/touchcancel/multitouch/pause/track change)
    // all share cancel(): restore base rate, never leave a stuck boost
    for (const baseRate of [1, 1.5, 3, 100]) {
      const rig = makeRig(baseRate);
      rig.ctrl.start('touch');
      assert.equal(rig.ctrl.cancel(), true);
      assert.equal(rig.ctrl.state.active, false, 'cancel must end the boost');
      assert.deepEqual(rig.applied, [2, baseRate], `cancel must restore base ${baseRate}`);
    }
    {
      const rig = makeRig(1);
      assert.equal(rig.ctrl.cancel(), false, 'cancel with no active boost is a no-op');
    }

    // Menu speed change during a hold updates the restore target coherently
    {
      const rig = makeRig(1);
      rig.ctrl.start('space');
      rig.setBase(0.75); // user picked 0.75x from the menu mid-hold
      rig.ctrl.setBaseRate(0.75);
      rig.ctrl.stop('space');
      assert.deepEqual(rig.applied, [2, 0.75], 'release must restore the menu-chosen rate');
    }
    {
      // Choosing 2.0x from the menu during a hold stays coherent (no rate jump on release)
      const rig = makeRig(1.5);
      rig.ctrl.start('touch');
      rig.setBase(2);
      rig.ctrl.setBaseRate(2);
      rig.ctrl.stop('touch');
      assert.deepEqual(rig.applied, [2, 2]);
    }
    {
      // Turbo base restored exactly after hold
      const rig = makeRig(100);
      rig.ctrl.start('mouse');
      rig.ctrl.stop('mouse');
      assert.deepEqual(rig.applied, [2, 100], 'turbo 100x must be restored exactly');
    }

    // player-app wiring: all three triggers route through the controller and
    // blur/visibility cancellation listeners are registered
    const appJs = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(appJs.includes('createSpeedBoostController'), 'player-app must use the shared controller');
    assert.ok(!/base \* 2/.test(appJs), 'no base*2 multiplication may remain');
    assert.ok(appJs.includes("window.addEventListener('blur', () => boostController.cancel())"), 'blur must cancel an active hold');
    assert.ok(appJs.includes('visibilitychange'), 'backgrounding must cancel an active hold');
    assert.ok(appJs.includes('boostController.setBaseRate(chosen)'), 'menu speed change must update the restore target');
  });

  // 36. Volume 200% overdrive (behavioral: staging math, persistence, headroom)
  await runTest('Volume overdrive: real 0..200% staging, 100% default, persistence & tested peak ceiling', async () => {
    const od = await import('../js/modules/volume-overdrive.js');
    assert.equal(od.MAX_VOLUME, 2);

    // Staging math: <=100% element-only, >100% element at 1.0 + real gain
    assert.deepEqual(od.resolveVolumeStages(0.5), { clamped: 0.5, elementVolume: 0.5, gain: 1, overdrive: false });
    assert.deepEqual(od.resolveVolumeStages(1), { clamped: 1, elementVolume: 1, gain: 1, overdrive: false });
    assert.deepEqual(od.resolveVolumeStages(1.5), { clamped: 1.5, elementVolume: 1, gain: 1.5, overdrive: true });
    assert.deepEqual(od.resolveVolumeStages(2), { clamped: 2, elementVolume: 1, gain: 2, overdrive: true });
    assert.deepEqual(od.resolveVolumeStages(3.7).clamped, 2, 'values above 200% clamp to 2');
    assert.equal(od.clampVolume(-4), 0);
    assert.equal(od.clampVolume(NaN), 0);

    // Peak headroom: synthesized representative material through the exact
    // shaper curve at 200% must never exceed the defined ceiling
    const sampleRate = 8000;
    const seconds = 0.25;
    const n = Math.floor(sampleRate * seconds);
    const materials = {
      fullScaleSine: (i) => Math.sin((2 * Math.PI * 440 * i) / sampleRate),
      hotNoise: (i) => 0.95 * (Math.sin(i * 12.9898) * 43758.5453 % 1),
      quietSine: (i) => 0.1 * Math.sin((2 * Math.PI * 220 * i) / sampleRate),
    };
    for (const gain of [1.25, 1.5, 2]) {
      const curve = od.makeOverdriveCurve(gain);
      assert.ok(curve instanceof Float32Array);
      // Curve endpoints stay within the ceiling (WaveShaper clamps input to them)
      assert.ok(Math.abs(curve[0]) <= od.OVERDRIVE_CEILING + 1e-6);
      assert.ok(Math.abs(curve[curve.length - 1]) <= od.OVERDRIVE_CEILING + 1e-6);
      for (const [name, gen] of Object.entries(materials)) {
        let peak = 0;
        for (let i = 0; i < n; i++) {
          const x = gen(i);
          // emulate WaveShaper: gain then curve lookup with input clamp
          const pre = Math.max(-1, Math.min(1, x));
          const y = od.applyOverdriveCurve(pre, gain);
          peak = Math.max(peak, Math.abs(y));
        }
        assert.ok(peak <= od.OVERDRIVE_CEILING + 1e-6, `${name} at ${gain * 100}% must never exceed the ceiling (peak ${peak})`);
      }
    }
    // Real amplification: quiet material at 200% gets ~2x louder (small-signal gain)
    {
      let inPeak = 0;
      let outPeak = 0;
      for (let i = 0; i < n; i++) {
        const x = materials.quietSine(i);
        inPeak = Math.max(inPeak, Math.abs(x));
        outPeak = Math.max(outPeak, Math.abs(od.applyOverdriveCurve(x, 2)));
      }
      const ratio = outPeak / inPeak;
      assert.ok(ratio > 1.9 && ratio <= 2.01, `quiet material at 200% must really be amplified ~2x (got ${ratio.toFixed(3)}x)`);
    }

    // Storage: fresh default is 100%, persisted 150%/200% round-trip, legacy clamp healed to 0..2
    const fresh = storageMod.createEmptyState();
    assert.equal(fresh.volume, 1, 'fresh installs must default to 100%');
    const roundTrip = storageMod.sanitizeState({ volume: 1.5 });
    assert.equal(roundTrip.volume, 1.5, '150% must survive the storage round-trip');
    const roundTrip2 = storageMod.sanitizeState({ volume: 2 });
    assert.equal(roundTrip2.volume, 2, '200% must survive the storage round-trip');
    const legacyClamped = storageMod.sanitizeState({ volume: 9 });
    assert.equal(legacyClamped.volume, 2, 'stored volume clamps to the 0..2 domain');

    // Wiring: slider max=2 default 1, setVolume uses the staging module, UI marks overdrive
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('id="volumeSlider" class="range-input volume-slider" min="0" max="2"'), 'slider must reach 200%');
    const appJs = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(appJs.includes('resolveVolumeStages'), 'setVolume must use the shared staging math');
    assert.ok(appJs.includes('is-overdrive'), 'UI must mark volume above 100%');
    assert.ok(appJs.includes('setOverdrive'), 'Web Audio overdrive stage must be wired');
    const css = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
    assert.ok(css.includes('.volume-readout.is-overdrive'), 'CSS must style the >100% indicator');
  });

  // 37. Android hierarchical library navigation (behavioral state machine + native wiring)
  await runTest('Android library: file-manager hierarchy, breadcrumbs, Back & lazy one-level SAF listing', async () => {
    const { createLibraryNavigator } = await import('../js/modules/library-navigation.js');
    const nav = createLibraryNavigator();

    // Root listing shows granted folders, not their contents
    nav.setRoots([
      { treeUri: 'content://tree/a', name: 'Music' },
      { treeUri: 'content://tree/b', name: 'Movies' },
    ]);
    assert.equal(nav.isBrowsing(), false);
    assert.equal(nav.getRoots().length, 2);
    assert.equal(nav.getCurrentDocId(), null, 'no docId in roots view');
    assert.equal(nav.canGoUp(), false, 'Back at roots view is not consumed');

    // Enter a root, descend two levels
    assert.equal(nav.enterRoot('content://tree/a'), true);
    assert.equal(nav.getCurrentDocId(), '', 'tree root lists with blank docId');
    assert.equal(nav.openFolder({ docId: 'a:Rock', name: 'Rock' }), true);
    assert.equal(nav.openFolder({ docId: 'a:Rock/Live', name: 'Live' }), true);
    assert.equal(nav.getCurrentDocId(), 'a:Rock/Live');
    assert.deepEqual(
      nav.getBreadcrumbs().map((b) => b.name),
      ['Music', 'Rock', 'Live'],
      'breadcrumb path must track the descent'
    );

    // Back climbs one level at a time, then returns to roots
    assert.equal(nav.goUp(), true);
    assert.equal(nav.getCurrentDocId(), 'a:Rock');
    assert.equal(nav.goUp(), true);
    assert.equal(nav.isBrowsing(), true, 'one level up from a subfolder stays inside the tree root');
    assert.equal(nav.goUp(), true);
    assert.equal(nav.isBrowsing(), false, 'Back from the tree root returns to the roots view');
    assert.equal(nav.goUp(), false, 'Back at roots view is left to the app back stack');

    // Breadcrumb jump
    nav.enterRoot('content://tree/b');
    nav.openFolder({ docId: 'b:Action', name: 'Action' });
    nav.openFolder({ docId: 'b:Action/2026', name: '2026' });
    assert.equal(nav.jumpToDepth(0), true);
    assert.equal(nav.getCurrentDocId(), '', 'jumping to the first crumb lands on the tree root');

    // Removing the active root resets browsing
    nav.openFolder({ docId: 'b:Action', name: 'Action' });
    nav.setRoots([{ treeUri: 'content://tree/a', name: 'Music' }]);
    assert.equal(nav.isBrowsing(), false, 'revoked root resets to the roots view');

    // Level ordering: subfolders first, then files, each alphabetical
    const sorted = nav.sortLevel(
      [{ name: 'Zeta' }, { name: 'alpha' }],
      [{ name: 'b.mp3' }, { name: 'A.mp4' }]
    );
    assert.deepEqual(sorted.folders.map((f) => f.name), ['alpha', 'Zeta']);
    assert.deepEqual(sorted.files.map((f) => f.name), ['A.mp4', 'b.mp3']);

    // Kotlin: lazy one-level SAF listing exists and uses buildChildDocumentsUriUsingTree
    const helperKt = fs.readFileSync(path.join(ROOT, 'desktop/android-native/AazMediaHelper.kt'), 'utf8');
    assert.ok(helperKt.includes('fun listSafChildren('), 'AazMediaHelper must expose one-level SAF listing');
    assert.ok(helperKt.includes('fun describeSafTree('), 'AazMediaHelper must expose shallow grant describe');
    const listFn = helperKt.slice(helperKt.indexOf('fun listSafChildren('));
    assert.ok(listFn.includes('buildChildDocumentsUriUsingTree'), 'one-level listing must use DocumentsContract children URI');
    assert.ok(!listFn.slice(0, listFn.indexOf('fun scanSafTree')).includes('scanTreeNode'), 'one-level listing must not recurse');
    const mainKt = fs.readFileSync(path.join(ROOT, 'desktop/android-native/MainActivity.kt'), 'utf8');
    assert.ok(mainKt.includes('fun listSafChildren(callbackId: String'), 'MainActivity must bridge listSafChildren to JS');
    assert.ok(mainKt.includes('fun selectFolderShallow(callbackId: String'), 'MainActivity must support shallow grants');
    assert.ok(mainKt.includes('takePersistableUriPermission'), 'grants must persist across restarts');

    // Bridge + UI wiring
    const bridgeJs = fs.readFileSync(path.join(ROOT, 'js/core/desktop-bridge.js'), 'utf8');
    assert.ok(bridgeJs.includes('listSafChildren'), 'desktop-bridge must expose listSafChildren');
    assert.ok(bridgeJs.includes('selectFolderShallow'), 'desktop-bridge must expose selectFolderShallow');
    const p3 = fs.readFileSync(path.join(ROOT, 'js/ui/phase3-controller.js'), 'utf8');
    assert.ok(p3.includes('createLibraryNavigator'), 'phase3 must use the navigator');
    assert.ok(p3.includes('libraryHandleBack'), 'phase3 must expose libraryHandleBack');
    const appJs = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(appJs.includes('phase3.libraryHandleBack()'), 'Android Back must consult the library navigator first');
  });

  // 38. Mobile top bar: logo-only on Android/narrow layouts, wordmark kept on desktop
  await runTest('Mobile top bar: logo-only branding on Android & narrow widths, desktop wordmark preserved', () => {
    const css = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
    assert.ok(css.includes('html.is-android .tabstrip-brand > span'), 'Android must hide the header wordmark');
    assert.ok(css.includes('@media (max-width: 768px)'), 'narrow layouts must hide the header wordmark');
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('tabstrip-brand'), 'brand block must remain (logo SVG)');
  });


  // 39. Hamza rebrand: old-brand backup still imports, renamed release assets still match updater predicates, identity preserved
  await runTest('Hamza rebrand: legacy AAZ backup import, renamed-asset updater matching & identity preservation', () => {
    // (a) Backup exported by AAZ Player 1.8.0 (app tag "AAZ Player") must still restore
    const legacyBackup = JSON.stringify({
      app: 'AAZ Player',
      backupFormat: 'aaz-backup-v1',
      schemaVersion: 4,
      exportedAt: '2026-11-20T00:00:00.000Z',
      state: { savedPlaylists: [{ id: 'pl_old', name: 'Old Brand Playlist', trackCount: 1 }] },
      prefs: { theme: 'dark', skin: 'foliage', lang: 'ar' },
    });
    const memLegacy = createMemoryStorage();
    const smLegacy = storageMod.createStorageManager(memLegacy);
    const resLegacy = smLegacy.importBackupJson(legacyBackup);
    assert.equal(resLegacy.ok, true, 'legacy AAZ Player backup must import');
    assert.equal(resLegacy.state.savedPlaylists[0].name, 'Old Brand Playlist');
    // New exports carry the Hamza tag while keeping the aaz-backup-v1 format key
    const newExport = smLegacy.exportBackupJson({});
    assert.ok(newExport.includes('"app": "همزة"'), 'new exports must be tagged همزة');
    assert.ok(newExport.includes('"backupFormat": "aaz-backup-v1"'), 'backup format key must stay aaz-backup-v1');

    // (b) Renamed release assets still satisfy both updater selection predicates
    const releaseYml = fs.readFileSync(path.join(ROOT, '.github/workflows/release.yml'), 'utf8');
    assert.ok(releaseYml.includes('Hamza-Setup-$ver.exe'), 'Windows setup asset renamed to Hamza');
    assert.ok(releaseYml.includes('Hamza-Portable-$ver.exe'), 'Windows portable asset renamed to Hamza');
    assert.ok(releaseYml.includes('Hamza-Android-arm64-${REL_VERSION}.apk'), 'Android APK asset renamed to Hamza');
    assert.ok(releaseYml.includes('"aaz-player|version='), 'Minisign trusted-comment protocol prefix must stay aaz-player|');
    assert.ok(releaseYml.includes('"${FINAL_NAME}.sha256"'), 'APK sha256 companion must use exact APK name');
    // Windows predicate (lib.rs): .exe && contains("setup"), fallback excludes "portable"
    const winSetup = 'Hamza-Setup-1.9.0.exe'.toLowerCase();
    const winPortable = 'Hamza-Portable-1.9.0.exe'.toLowerCase();
    assert.ok(winSetup.endsWith('.exe') && winSetup.includes('setup'), 'Hamza setup asset matches Windows updater predicate');
    assert.ok(!(winPortable.endsWith('.exe') && !winPortable.includes('portable')), 'Hamza portable must stay excluded from fallback selection');
    // Android predicate (AazUpdater.kt): .apk with arm64/aarch64 preferred, sha file name matches
    const apkName = 'Hamza-Android-arm64-1.9.0.apk'.toLowerCase();
    assert.ok(apkName.endsWith('.apk') && (apkName.includes('arm64') || apkName.includes('aarch64')), 'Hamza APK matches Android updater predicate');
    assert.equal(`${apkName}.sha256`, 'hamza-android-arm64-1.9.0.apk.sha256', 'sha companion naming stays consistent');

    // (c) Installed-app identity & user data continuity preserved
    const tauriConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/tauri.conf.json'), 'utf8'));
    assert.equal(tauriConf.identifier, 'com.aaz.player', 'Tauri identifier must stay com.aaz.player');
    assert.equal(tauriConf.productName, 'Hamza', 'productName becomes Hamza');
    const storageSrc = fs.readFileSync(path.join(ROOT, 'js/modules/storage-manager.js'), 'utf8');
    assert.ok(storageSrc.includes('aaz_media_player_state'), 'localStorage keys must stay aaz_*');
    const libRs = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/src/lib.rs'), 'utf8');
    assert.ok(libRs.includes('aaz-player|'), 'Rust updater must keep aaz-player| signature prefix');

    // (d) No user-visible AAZ Player strings remain in shipped UI surfaces
    const surfaces = [
      'index.html', 'js/app/player-app.js', 'js/ui/phase3-controller.js', 'js/ui/workspace-shell.js',
      'js/utils/error-handler.js', 'js/modules/playlist-io.js', 'js/modules/storage-manager.js',
      'desktop/android-native/AazCastHelper.kt', 'desktop/android-native/AazPlaybackService.kt',
      'desktop/android-native/MainActivity.kt', 'desktop/android-native/AazMediaHelper.kt',
      'desktop/android-native/AazUpdater.kt',
      'desktop/src-tauri/tauri.conf.json', 'desktop/src-tauri/src/lib.rs', 'desktop/scripts/configure-android.cjs',
      'desktop/package.json', 'metadata.json',
    ];
    for (const rel of surfaces) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(!src.includes('AAZ Player'), `${rel} must not contain user-visible 'AAZ Player'`);
      assert.ok(!src.includes('حمزة'), `${rel} must not contain the misspelled Arabic product name`);
    }
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('<title>همزة</title>'), 'document title must be همزة');
    const installerHooks = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/windows/hooks.nsh'), 'utf8');
    assert.ok(installerHooks.includes('DisplayName" "همزة"'), 'Windows uninstall display name must use همزة');
    assert.ok(installerHooks.includes('Delete "$SMPROGRAMS\\حمزة.lnk"'), 'upgrade must remove the legacy Start menu shortcut');
    assert.ok(installerHooks.includes('Delete "$DESKTOP\\حمزة.lnk"'), 'upgrade must remove the legacy Desktop shortcut');
    const rustSource = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/src/lib.rs'), 'utf8');
    assert.ok(rustSource.includes('همزة Cast'), 'native LAN receiver UI must use the corrected Arabic brand');
    const rustFolderReader = rustSource.slice(rustSource.indexOf('async fn aaz_read_folder('), rustSource.indexOf('async fn aaz_read_text_file('));
    assert.ok(rustFolderReader.includes('authorized_dirs'), 'saved-folder reads must check an existing folder grant');
    const inspectPathsRust = rustSource.slice(rustSource.indexOf('async fn aaz_inspect_paths('), rustSource.indexOf('fn aaz_set_always_on_top('));
    assert.ok(inspectPathsRust.includes('base_file_path') && inspectPathsRust.includes('authorized_files'), 'playlist path inspection must be anchored to a native-selected playlist or prior file grant');
    assert.ok(inspectPathsRust.includes('canon.starts_with(dir)') && inspectPathsRust.includes('canon.is_file()'), 'playlist path inspection must canonicalize files and block traversal outside granted folders');
    assert.ok(rustFolderReader.includes('pick_folder()'), 'ungranted saved-folder paths must require a native folder picker');
    assert.ok(rustFolderReader.includes('#[cfg(not(target_os = "android"))]'), 'native folder picker must remain desktop-only; Android uses SAF');
    const bridgeSource = fs.readFileSync(path.join(ROOT, 'js/core/desktop-bridge.js'), 'utf8');
    assert.ok(bridgeSource.includes("lang: win.document?.documentElement?.lang || 'en'"), 'saved-folder permission picker must receive the current UI language');
    assert.ok(bridgeSource.includes('inspectPaths: (paths, baseFilePath = null)'), 'playlist inspection must pass the selected playlist path as its permission anchor');
    assert.ok(!rustSource.includes('AAZ Cast'), 'native LAN receiver UI must not expose the legacy brand');
    const phase3Source = fs.readFileSync(path.join(ROOT, 'js/ui/phase3-controller.js'), 'utf8');
    assert.ok(!phase3Source.includes('AAZ Desktop App'), 'English library copy must not expose the legacy brand');
    const errorSource = fs.readFileSync(path.join(ROOT, 'js/utils/error-handler.js'), 'utf8');
    assert.ok(!errorSource.includes('[AAZ'), 'error log labels must not expose the legacy brand');
    const appSource = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(appSource.includes('همزة_${safeBase}_${timeStamp}.png'), 'snapshot filenames must use the corrected Arabic brand');
    assert.ok(!appSource.includes('AAZ_${safeBase}_${timeStamp}.png'), 'snapshot filenames must not expose the legacy brand');
    // Existing native Windows taskbar controls and Mini Player are audited, not duplicated.
    const taskbarSource = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/src/taskbar.rs'), 'utf8');
    assert.ok(taskbarSource.includes('ITaskbarList3') && taskbarSource.includes('ThumbBarAddButtons') && taskbarSource.includes('ThumbBarUpdateButtons'), 'Windows taskbar thumbnail toolbar must use the native ITaskbarList3 implementation');
    assert.ok(taskbarSource.includes('THBN_CLICKED') && taskbarSource.includes('aaz:taskbar-action'), 'native taskbar clicks must route through the existing playback event');
    const shellSource = fs.readFileSync(path.join(ROOT, 'js/ui/workspace-shell.js'), 'utf8');
    assert.ok(shellSource.includes('onTaskbarAction') && shellSource.includes('activeTabId'), 'taskbar actions must be routed to the active tab');
    assert.ok(shellSource.includes("window.addEventListener('resize'") && shellSource.includes('windowLayout.scheduleGeometrySave'), 'manual window resizing must persist Mini Player geometry');
    const miniUiSource = fs.readFileSync(path.join(ROOT, 'js/ui/phase3-controller.js'), 'utf8');
    assert.ok(miniUiSource.includes('MINI_SIZE_PRESETS') && miniUiSource.includes("label: 'S'") && miniUiSource.includes("label: 'M'") && miniUiSource.includes("label: 'L'"), 'Mini Player must retain S/M/L size presets');
    const miniLayoutSource = fs.readFileSync(path.join(ROOT, 'js/modules/window-layout.js'), 'utf8');
    assert.ok(miniLayoutSource.includes('resizeMiniPreset') && miniLayoutSource.includes('captureAndSaveCurrentGeometry'), 'Mini Player resizing and geometry persistence must remain connected');

    const arabicName = 'همزة';
    assert.deepEqual(Array.from(arabicName, (ch) => ch.codePointAt(0)), [0x0647, 0x0645, 0x0632, 0x0629], 'Arabic display name must be exactly همزة');
    // Full text-file sweep: every remaining legacy token must have a documented compatibility/history reason.
    const scanExtensions = new Set(['.js', '.cjs', '.mjs', '.ts', '.json', '.html', '.css', '.md', '.rs', '.kt', '.nsh', '.toml', '.yml', '.yaml', '.xml', '.txt', '.properties', '.gradle', '.bat', '.ps1', '.svg']);
    const ignoredDirs = new Set(['.git', 'node_modules', 'dist', 'target', 'gen', '.gradle']);
    const scanFiles = [];
    const walkTextFiles = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          if (!ignoredDirs.has(entry.name)) walkTextFiles(path.join(dir, entry.name));
        } else if (entry.isFile() && scanExtensions.has(path.extname(entry.name).toLowerCase())) {
          scanFiles.push(path.join(dir, entry.name));
        }
      }
    };
    walkTextFiles(ROOT);
    const intentionalLegacyHits = [];
    const legacyReason = (rel, line) => {
      if (rel.startsWith('desktop/app/')) return 'generated frontend mirror; canonical root source is scanned separately and CI syncs this directory from it';
      if (rel === 'CHANGELOG.md') return 'historical release notes; do not rewrite past release history';
      if (rel === 'tests/run-tests.cjs') return 'legacy backup fixtures, negative assertions, and compatibility tests';
      if (rel === 'desktop/src-tauri/windows/hooks.nsh' && line.includes('حمزة.lnk')) return 'remove shortcuts created by the misspelled v1.14.1 installer';
      if (rel === 'desktop/src-tauri/src/lib.rs' && (line.includes('AAZ-Player-Updater') || line.includes('AAZ-Player-Setup-') || line.includes('AAZ-Player_') || line.includes('X-AAZ-Token'))) return 'legacy updater User-Agent/cache prefix or signed-installer regression fixture';
      if (rel === 'js/app/player-app.js' && line.includes('AAZMediaPlayerDB')) return 'persistent IndexedDB database name; renaming requires a data migration';
      if (['desktop/android-native/MainActivity.kt', 'js/core/desktop-bridge.js', 'docs/MEDIA-ENGINES.md'].includes(rel) && line.includes('AAZAndroid')) return 'existing Kotlin/JavaScript bridge contract; renaming requires coordinated compatibility migration';
      if (line.includes('AAZ_MEDIA3') || line.includes('AAZ_UPDATER_')) return 'existing build, signing, or CI environment variable contract';
      if (rel === '.github/workflows/ci.yml' && line.includes('O=AAZ')) return 'publisher/organization metadata in the preview signing certificate';
      if (line.includes('AAZ_ANDROID_APP_ID') || line.includes('AAZ_APP_LABEL')) return 'build variable names for the side-by-side preview application id and launcher label';
      if (rel === '.github/workflows/ui-preview.yml' && line.includes('com.aaz.player.preview')) return 'Android application id derived from the existing com.aaz.player package; renaming it would collide with the stable app';
      if (rel === 'desktop/android-native/AazCastHelper.kt' && line.includes('AAZPlayer/1.7')) return 'UPnP client User-Agent sent to local cast receivers';
      if (rel === 'desktop/android-native/AazPlaybackService.kt' && (line.includes('AAZPlayerServiceSession') || line.includes('AAZPlayer::PlaybackWakeLock'))) return 'internal Android MediaSession and wake-lock diagnostic identifiers';
      if (rel === 'desktop/android-native/AazUpdater.kt' && line.includes('AAZ-Player-Android')) return 'legacy Android updater HTTP User-Agent';
      if (rel === 'desktop/package.json' && line.includes('"author": "AAZ"')) return 'author metadata, not product branding';
      if (rel === 'desktop/src-tauri/Cargo.toml' && line.includes('authors = ["AAZ"]')) return 'author metadata, not product branding';
      if (['README.md', 'desktop/README.md'].includes(rel) && line.includes('AAZ_UPDATER_')) return 'documented GitHub signing-secret names; changing them would break release configuration';
      return '';
    };
    for (const absPath of scanFiles) {
      const rel = path.relative(ROOT, absPath).split(path.sep).join('/');
      const lines = fs.readFileSync(absPath, 'utf8').split('\n');
      lines.forEach((line, idx) => {
        if (!/(حمزة|AAZ Player|AAZ|AZ0)/.test(line)) return;
        const reason = legacyReason(rel, line);
        assert.ok(reason, `Undocumented legacy branding hit in ${rel}:${idx + 1}: ${line.trim()}`);
        intentionalLegacyHits.push(`${rel}:${idx + 1} — ${reason}`);
      });
    }
    console.log('[brand-sweep] Intentional legacy references:\n' + intentionalLegacyHits.join('\n'));

  });

  // 41. Hamza brand assets + floating auto-dismiss toast
  await runTest('Hamza brand & toasts: icon asset wired everywhere, floating auto-dismiss notice, accent-text token on light skins', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(fs.existsSync(path.join(ROOT, 'public/brand/hamza-icon.svg')), 'Hamza icon SVG must ship in public/brand');
    assert.ok(!fs.existsSync(path.join(ROOT, 'public/brand/az0-icon.svg')), 'old AZ0 brand assets must be gone');
    assert.ok(indexHtml.includes('./brand/hamza-icon.svg'), 'index.html must reference the Hamza icon (favicon + header)');
    assert.ok(indexHtml.includes('<span class="brand-wordmark">همزة</span>'), 'header wordmark must read همزة');
    const icoSize = fs.statSync(path.join(ROOT, 'desktop/assets/icon.ico')).size;
    assert.ok(icoSize > 4000, 'desktop icon.ico must be a real multi-size icon');
    const css = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
    const noticeBlock = css.slice(css.indexOf('.status-notice {'), css.indexOf('.status-notice.is-showing'));
    assert.ok(/position:\s*fixed/.test(noticeBlock), 'status notice must float (position: fixed) so it never takes video space');
    const app = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(app.includes('scheduleNoticeHide(ms)'), 'showNotice must schedule an auto-dismiss');
    assert.ok(app.includes('function noticeDurationMs'), 'notice duration must be computed (errors/undo stay longer)');
    assert.ok(app.includes("document.fullscreenElement"), 'toast must re-host inside the fullscreen element');
    const themes = fs.readFileSync(path.join(ROOT, 'css/themes.css'), 'utf8');
    const lightBlocks = themes.match(/:root\[data-skin="[a-z0-9]+"\]\[data-theme="light"\]\s*\{[^}]*\}/g) || [];
    assert.ok(lightBlocks.length >= 14, 'light skin blocks must be present');
    assert.ok(css.includes('var(--accent-text, var(--accent))'), 'accent-coloured text must use --accent-text with accent fallback');
  });

  // 42. Visualizer engine helpers
  await runTest('Visualizer: mode/prefs sanitising, legacy ids migrate, log-band ranges are ordered and in-bounds', async () => {
    const viz = await import(pathToFileURL(path.join(ROOT, 'js/modules/visualizer.js')).href);
    assert.deepEqual([...viz.VIZ_MODES], ['spectrum', 'silk', 'halo', 'stereo', 'led', 'heat', 'ripple', 'off']);
    assert.equal(viz.sanitizeVizMode('wave'), 'silk', 'legacy wave must migrate to silk');
    assert.equal(viz.sanitizeVizMode('orb'), 'halo', 'legacy orb must migrate to halo');
    assert.equal(viz.sanitizeVizMode('nonsense'), 'spectrum');
    assert.equal(viz.sanitizeVizMode(null), 'spectrum');
    const prefs = viz.sanitizeVizPrefs({ palette: 'evil', sensitivity: 99, showLogo: 'x' });
    assert.equal(prefs.palette, 'theme');
    assert.equal(prefs.sensitivity, 1.6);
    assert.equal(prefs.showLogo, true);
    assert.equal(viz.sanitizeVizPrefs({ sensitivity: -5 }).sensitivity, 0.5);
    assert.equal(viz.sanitizeVizPrefs({ showLogo: false }).showLogo, false);
    assert.deepEqual(viz.sanitizeVizPrefs(null), { palette: 'theme', sensitivity: 1, showLogo: true });
    for (const [n, bins, sr] of [[24, 1024, 48000], [60, 512, 44100], [96, 1024, 96000]]) {
      const ranges = viz.computeBandRanges(n, bins, sr);
      assert.equal(ranges.length, n);
      let prevLo = -1;
      for (const [lo, hi] of ranges) {
        assert.ok(lo >= 0 && hi <= bins && hi > lo, 'range must be inside the spectrum and non-empty');
        assert.ok(lo >= prevLo, 'bands must be ordered low -> high');
        prevLo = lo;
      }
    }
  });

  await runTest('Visualizer wiring: full-bleed canvas behind stage, picker with 8 modes, themed colours, resize-aware, logo in centre', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
    const app = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    const engine = fs.readFileSync(path.join(ROOT, 'js/modules/visualizer.js'), 'utf8');
    const stageStart = indexHtml.indexOf('id="audioStage"');
    assert.ok(indexHtml.indexOf('id="visualizerCanvas"', stageStart) > stageStart, 'canvas must live inside the audio stage');
    assert.ok(!indexHtml.includes('visualizer-wrap'), 'boxed visualizer wrapper must be gone');
    const modeBtns = indexHtml.match(/class="viz-mode-btn[^"]*" data-viz="[a-z]+"/g) || [];
    assert.equal(modeBtns.length, 8, 'picker must offer all 8 styles');
    assert.ok(/\.viz-bg-canvas\s*\{[^}]*position:\s*absolute[^}]*inset:\s*0/.test(css), 'canvas must be a full-bleed absolute layer');
    assert.ok(app.includes("localStorage.setItem('aaz_viz_prefs'") && app.includes("localStorage.setItem('aaz_viz_mode'"), 'style and options must persist');
    assert.ok(engine.includes("getPropertyValue('--accent')"), 'colours must come from the active theme/skin');
    assert.ok(engine.includes('ResizeObserver'), 'visuals must re-layout on resize (no stale scaling)');
    assert.ok(engine.includes('drawLogo'), 'halo/ripple centre must use the logo');
    assert.ok(!/AZ0|aaz-player/i.test(engine), 'no old app name inside the visualizers');
  });

  // 43. Split view helpers + messaging
  await runTest('Split view: prefs, orientation, geometry fills the host exactly, pointer ratio clamps/snaps', async () => {
    const sv = await import(pathToFileURL(path.join(ROOT, 'js/modules/split-view.js')).href);
    assert.deepEqual(sv.sanitizeSplitPrefs(null), { ratio: 0.5, orientation: 'auto', soloAudio: false });
    assert.equal(sv.sanitizeSplitPrefs({ ratio: 5 }).ratio, sv.SPLIT_MAX_RATIO);
    assert.equal(sv.sanitizeSplitPrefs({ ratio: -1 }).ratio, sv.SPLIT_MIN_RATIO);
    assert.equal(sv.sanitizeSplitPrefs({ orientation: 'diag' }).orientation, 'auto');
    assert.equal(sv.resolveSplitOrientation('auto', 1280), 'h');
    assert.equal(sv.resolveSplitOrientation('auto', 390), 'v', 'phones stack the two sides');
    assert.equal(sv.resolveSplitOrientation('h', 400), 'v', 'side by side is refused on tiny widths');
    assert.equal(sv.resolveSplitOrientation('v', 1600), 'v');
    for (const [w, h, ratio, o] of [[1280, 724, 0.5, 'h'], [1001, 733, 0.37, 'h'], [390, 700, 0.5, 'v'], [777, 513, 0.8, 'v']]) {
      const L = sv.computeSplitLayout({ ratio, orientation: o, hostWidth: w, hostHeight: h });
      if (o === 'h') {
        assert.equal(L.first.w + L.divider.w + L.second.w, w, 'horizontal layout must fill the width exactly');
        assert.equal(L.first.h, h);
        assert.equal(L.second.x, L.first.w + L.divider.w);
      } else {
        assert.equal(L.first.h + L.divider.h + L.second.h, h, 'stacked layout must fill the height exactly');
        assert.equal(L.first.w, w);
        assert.equal(L.second.y, L.first.h + L.divider.h);
      }
    }
    assert.equal(sv.ratioFromPointer({ pointer: 640, hostWidth: 1280, hostHeight: 700, orientation: 'h' }), 0.5, 'centre snaps to 50%');
    assert.equal(sv.ratioFromPointer({ pointer: 5, hostWidth: 1280, hostHeight: 700, orientation: 'h' }), sv.SPLIT_MIN_RATIO);
    assert.equal(sv.ratioFromPointer({ pointer: 5000, hostWidth: 1280, hostHeight: 700, orientation: 'h' }), sv.SPLIT_MAX_RATIO);
    assert.deepEqual(sv.listSplitCandidates([{ id: 'a' }, { id: 'b' }, { id: 'c' }], 'b').map((t) => t.id), ['a', 'c']);
  });

  await runTest('Split view messaging: strict validation of split requests/state, forged payloads rejected', async () => {
    const m = await import(pathToFileURL(path.join(ROOT, 'js/core/messaging.js')).href);
    const origin = 'http://127.0.0.1:3000';
    const fakeWin = {};
    const resolveTab = (w) => (w === fakeWin ? { id: 'tab_1' } : null);
    const recv = (data) => m.receiveTabMessage({ origin, source: fakeWin, data }, resolveTab, origin);
    const ok = recv({ type: 'aaz-split-request', tabId: 'tab_1', action: 'swap' });
    assert.ok(ok && ok.message.action === 'swap', 'valid split request must pass');
    assert.equal(recv({ type: 'aaz-split-request', tabId: 'tab_1', action: 'format-disk' }), null, 'unknown action rejected');
    assert.equal(recv({ type: 'aaz-split-request', tabId: 'tab_1', action: 'open-paths', paths: [] }), null, 'empty path list rejected');
    const withPaths = recv({ type: 'aaz-split-request', tabId: 'tab_1', action: 'open-paths', paths: ['C:\\a.mp4', 42, ''] });
    assert.deepEqual(withPaths.message.paths, ['C:\\a.mp4'], 'non-string / empty paths are dropped');
    assert.equal(recv({ type: 'aaz-split-request', tabId: 'tab_1', action: 'open-files', files: [{ name: 'fake.mp4' }] }), null, 'plain objects are not Files');
    assert.ok(recv({ type: 'aaz-split-focus', tabId: 'tab_1' }), 'focus report must pass');
    // Shell -> pane direction
    const shellWin = {};
    const recvPane = (data) => m.receiveShellMessage({ origin, source: shellWin, data }, shellWin, origin);
    const st = recvPane({ type: 'aaz-split-state', active: 1, focused: 0, side: 'bogus', soloAudio: 'yes' });
    assert.ok(st, 'valid split state must pass');
    assert.equal(st.active, true);
    assert.equal(st.side, 'first', 'unknown side falls back');
    assert.equal(recvPane({ type: 'aaz-open-files', files: ['nope'] }), null);
    const src = fs.readFileSync(path.join(ROOT, 'js/core/messaging.js'), 'utf8');
    for (const t of ['aaz-split-focus', 'aaz-split-request', 'aaz-split-state', 'aaz-open-picker', 'aaz-open-files']) {
      assert.ok(src.includes(`'${t}'`), `${t} must be an allow-listed message type`);
    }
  });

  await runTest('Split view wiring: shell layout/divider/menu, pane-side focus + solo audio, backup carries viz & split prefs', async () => {
    const shell = fs.readFileSync(path.join(ROOT, 'js/ui/workspace-shell.js'), 'utf8');
    const app = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
    assert.ok(html.includes('id="splitBtn"'), 'tab strip must expose the split button');
    for (const fn of ['function layoutSplit', 'function startSplit', 'function endSplit', 'function swapSplitSides', 'function rotateSplitLayout', 'function openSplitMenu']) {
      assert.ok(shell.includes(fn), `${fn} missing in shell`);
    }
    assert.ok(shell.includes('setPointerCapture'), 'divider must be draggable via pointer capture');
    assert.ok(shell.includes("'aaz-split-state'"), 'shell must tell each pane its split state');
    assert.ok(app.includes('function applySplitState') && app.includes("postToShell('aaz-split-focus')"), 'panes must report focus and apply state');
    assert.ok(app.includes('splitAutoMuted'), 'solo-audio auto-mute must restore the user mute state');
    assert.ok(app.includes('function openTwoFilesSplit'), 'open two files side by side must exist');
    assert.ok(css.includes('.split-divider') && css.includes('.tab-frame.is-split'), 'split styles missing');
    assert.ok(/data-cmd="split-toggle"/.test(html) && /data-cmd="split-open-two"/.test(html), 'menu entries missing');
    const sm = fs.readFileSync(path.join(ROOT, 'js/modules/storage-manager.js'), 'utf8');
    assert.ok(sm.includes('viz: readVizPrefs()') && sm.includes('split: readSplitPrefs()'), 'backup must include viz and split prefs');
  });

  // 47. Android touch-first rules
  await runTest('Android rules: page zoom/selection/context-menu locked, only the video can zoom, helpers behave', async () => {
    const rules = await import(pathToFileURL(path.join(ROOT, 'js/core/android-rules.js')).href);
    const zoom = await import(pathToFileURL(path.join(ROOT, 'js/modules/video-zoom.js')).href);
    assert.ok(/user-scalable=no/.test(rules.ANDROID_VIEWPORT_CONTENT) && /maximum-scale=1\b/.test(rules.ANDROID_VIEWPORT_CONTENT), 'viewport must forbid page zoom');
    assert.ok(/viewport-fit=cover/.test(rules.ANDROID_VIEWPORT_CONTENT), 'viewport must cover display cutouts');
    // Fake DOM nodes: only text inputs may show native menus / selection
    const mk = (matches) => ({ closest: (sel) => (matches ? {} : null) });
    assert.equal(rules.shouldBlockContextMenu(mk(false)), true, 'long-press menu blocked on normal UI');
    assert.equal(rules.shouldBlockContextMenu(mk(true)), false, 'text inputs keep native editing menu');
    assert.equal(rules.shouldBlockSelection(mk(false)), true);
    assert.equal(rules.shouldBlockMultiTouch(2, false), true, 'two-finger pinch on UI is blocked');
    assert.equal(rules.shouldBlockMultiTouch(2, true), false, 'pinch on the video is the one allowed zoom');
    assert.equal(rules.shouldBlockMultiTouch(1, false), false);
    assert.equal(zoom.clampVideoZoom(99), zoom.VIDEO_ZOOM_MAX);
    assert.equal(zoom.clampVideoZoom(0.2), zoom.VIDEO_ZOOM_MIN);
    assert.equal(zoom.snapVideoZoom(1.03), 1, 'near 1x snaps back to fit');
    const pan = zoom.clampVideoPan(9999, -9999, 2, 400, 300);
    assert.ok(Math.abs(pan.x) <= 200 && Math.abs(pan.y) <= 150, 'pan can never drag the picture away from the frame');
    assert.equal(zoom.clampVideoPan(50, 50, 1, 400, 300).x, 0, 'no panning at 1x');
  });

  await runTest('Android wiring: hover only for real pointers, 44-48px targets, touch copy, native WebView lockdown', () => {
    const css = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8') + fs.readFileSync(path.join(ROOT, 'css/themes.css'), 'utf8');
    // every :hover rule must live inside @media (hover: hover) so touch screens never get sticky hover
    let depthStack = [];
    let hoverOutside = 0;
    const tokens = css.replace(/\/\*[\s\S]*?\*\//g, '').split(/([{}])/);
    let pendingPrelude = '';
    for (const t of tokens) {
      if (t === '{') {
        depthStack.push(pendingPrelude.trim());
        pendingPrelude = '';
      } else if (t === '}') {
        depthStack.pop();
        pendingPrelude = '';
      } else {
        pendingPrelude += t;
        if (/:hover/.test(pendingPrelude) && !depthStack.some((p) => /@media\s*\(hover:\s*hover\)/.test(p)) && !depthStack.some((p) => /^@(?:-webkit-)?keyframes/.test(p))) {
          // selectors are only detected right before '{'; mark and clear to avoid double counting
          hoverOutside += 0;
        }
      }
    }
    // simpler, robust check: no top-level rule header containing :hover outside a hover media block
    const lines = css.split('\n');
    let inHover = 0;
    let braceDepthInHover = 0;
    for (const line of lines) {
      if (/@media \(hover: hover\)/.test(line)) { inHover = 1; braceDepthInHover = 0; }
      if (inHover) {
        braceDepthInHover += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
        if (braceDepthInHover <= 0 && !/@media \(hover: hover\)/.test(line)) inHover = 0;
        continue;
      }
      if (/:hover/.test(line) && /[{,]\s*$/.test(line)) hoverOutside += 1;
    }
    assert.equal(hoverOutside, 0, 'found :hover rules outside @media (hover: hover)');
    assert.ok(/html\.is-android-rules \.btn-icon\s*\{[^}]*min-height:\s*48px/.test(css), 'icon buttons must be 48px on Android');
    assert.ok(/html\.is-android \.topbar-right \.btn-icon,[\s\S]*?min-height:\s*44px/.test(css), 'topbar buttons must be at least 44px');
    assert.ok(/settings-control input\[type="checkbox"\]::before/.test(css), 'settings switches need an expanded hit area');
    assert.ok(/html\.is-android #miniPlayerBtn/.test(css), 'Android must not expose the desktop Mini Player entry point');
    const app = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(app.includes('emptyDescMobile'), 'touch copy must replace drag & drop wording on Android');
    const kt = fs.readFileSync(path.join(ROOT, 'desktop/android-native/MainActivity.kt'), 'utf8');
    for (const needle of ['setSupportZoom(false)', 'builtInZoomControls = false', 'setOnLongClickListener { true }', 'textZoom = 100', 'setSupportMultipleWindows(false)', 'OVER_SCROLL_NEVER']) {
      assert.ok(kt.includes(needle), `MainActivity must contain: ${needle}`);
    }
  });

  // 49. Media engines: format tables, shim, orchestrator, bridge API, rect geometry
  await runTest('Format support: engine tables are consistent, selection is conservative, errors name the codec', async () => {
    const fmt = await import(pathToFileURL(path.join(ROOT, 'js/core/format-support.js')).href);
    for (const ext of ['mp3', 'm4a', 'flac', 'wav', 'ogg', 'opus', 'mp4', 'webm']) {
      assert.equal(fmt.getEngineSupport(`a.${ext}`).web, 'yes', `${ext} should be web-safe`);
    }
    for (const ext of ['ac3', 'dts', 'wma', 'wmv', 'avi', 'flv', 'amr', 'ape', 'mpg', 'ts']) {
      assert.equal(fmt.getEngineSupport(`a.${ext}`).web, 'no', `${ext} is not playable by the media element`);
    }
    // Media3 has no ASF / APE / WavPack demuxer: these must be reported as unsupported everywhere, not silently attempted
    for (const ext of ['wma', 'wmv', 'ape', 'wv']) {
      assert.equal(fmt.getEngineSupport(`a.${ext}`).media3, 'no');
      assert.equal(fmt.isUnsupportedEverywhere(`a.${ext}`), true);
    }
    assert.equal(fmt.isUnsupportedEverywhere('a.ac3'), false);
    const ctx = (over = {}) => ({ nativeAvailable: true, pref: 'auto', key: 'k1', failedNativeKeys: new Set(), ...over });
    assert.equal(fmt.chooseEngine({ fileName: 'a.mp3', hasNativeUri: true }, ctx()), 'element', 'common formats stay on the element (keeps EQ/visualizer)');
    assert.equal(fmt.chooseEngine({ fileName: 'a.mkv', hasNativeUri: true }, ctx()), 'element');
    assert.equal(fmt.chooseEngine({ fileName: 'a.ac3', hasNativeUri: true }, ctx()), 'native');
    assert.equal(fmt.chooseEngine({ fileName: 'a.avi', hasNativeUri: true }, ctx()), 'native');
    assert.equal(fmt.chooseEngine({ fileName: 'a.ac3', hasNativeUri: true }, ctx({ nativeAvailable: false })), 'element', 'no native engine -> element');
    assert.equal(fmt.chooseEngine({ fileName: 'a.ac3', hasNativeUri: false }, ctx()), 'element', 'no content:// URI -> element');
    assert.equal(fmt.chooseEngine({ fileName: 'a.wma', hasNativeUri: true }, ctx()), 'element', 'hopeless for Media3 -> do not switch');
    assert.equal(fmt.chooseEngine({ fileName: 'a.mp3', hasNativeUri: true }, ctx({ pref: 'native' })), 'native');
    assert.equal(fmt.chooseEngine({ fileName: 'a.ac3', hasNativeUri: true }, ctx({ pref: 'element' })), 'element');
    assert.equal(fmt.chooseEngine({ fileName: 'a.ac3', hasNativeUri: true }, ctx({ failedNativeKeys: new Set(['k1']) })), 'element', 'never loops back to a failed native track');
    assert.equal(fmt.sanitizeEnginePref('weird'), 'auto');
    // silent-audio detector
    const base = { decodedBytes: 0, paused: false, muted: false, volume: 1, playedSeconds: 2 };
    assert.equal(fmt.detectSilentAudio(base), true);
    assert.equal(fmt.detectSilentAudio({ ...base, decodedBytes: 4096 }), false);
    assert.equal(fmt.detectSilentAudio({ ...base, muted: true }), false);
    assert.equal(fmt.detectSilentAudio({ ...base, playedSeconds: 0.5 }), false, 'wait for the decoder');
    assert.equal(fmt.detectSilentAudio({ ...base, decodedBytes: undefined }), false, 'non-Chromium: cannot tell');
    // messages
    assert.equal(fmt.codecLabel('video/hevc'), 'H.265 (HEVC)');
    assert.equal(fmt.codecLabel('audio/vnd.dts'), 'DTS');
    assert.ok(fmt.describeNativeError({ kind: 'no-decoder', codec: 'video/hevc' }, 'a.mkv', 'en').includes('H.265 (HEVC)'));
    assert.ok(fmt.describeNativeError({ kind: 'no-decoder', codec: 'audio/ac3' }, 'a.mkv', 'ar').includes('AC-3'));
    assert.ok(fmt.describeNativeError({ kind: 'unsupported-container', container: 'wmv' }, 'a.wmv', 'en').includes('wmv'));
  });

  await runTest('Native media shim: element becomes a view of the native player and is restored on uninstall', async () => {
    const shimMod = await import(pathToFileURL(path.join(ROOT, 'js/core/native-media-shim.js')).href);
    class FakeMedia extends EventTarget {
      constructor() { super(); this._src = 'orig'; this.removed = false; }
      get src() { return this._src; }
      set src(v) { this._src = v; }
      pause() {}
      removeAttribute() {}
      load() {}
    }
    const el = new FakeMedia();
    const calls = [];
    let handler = null;
    const native = {
      load: (spec) => calls.push(['load', spec]),
      play: () => calls.push(['play']),
      pause: () => calls.push(['pause']),
      seek: (s) => calls.push(['seek', s]),
      setRate: (r) => calls.push(['rate', r]),
      setVolume: (v) => calls.push(['volume', v]),
      setMuted: (m) => calls.push(['muted', m]),
      setLoop: (l) => calls.push(['loop', l]),
      release: () => calls.push(['release']),
      onEvent: (cb) => { handler = cb; return () => { handler = null; }; },
    };
    const events = [];
    ['loadedmetadata', 'durationchange', 'timeupdate', 'seeking', 'seeked', 'play', 'pause', 'ended', 'error', 'ratechange', 'volumechange'].forEach((t) => el.addEventListener(t, () => events.push(t)));
    const shim = shimMod.installNativeMediaShim(el, native, { onNativeError: (d) => calls.push(['nativeError', d.kind]) });
    shim.setSource('content://x/1');
    assert.equal(el.paused, true);
    assert.equal(el.src, 'content://x/1');
    assert.ok(Number.isNaN(el.duration));
    handler({ type: 'ready', duration: 120.5, videoWidth: 1920, videoHeight: 1080 });
    assert.equal(el.duration, 120.5);
    assert.equal(el.videoWidth, 1920);
    assert.equal(el.readyState, 4);
    assert.ok(events.includes('loadedmetadata') && events.includes('durationchange'));
    await el.play();
    assert.equal(el.paused, false);
    assert.deepEqual(calls.filter((c) => c[0] === 'play').length, 1);
    handler({ type: 'position', position: 12.25, duration: 120.5 });
    assert.equal(el.currentTime, 12.25);
    el.currentTime = 40;
    assert.equal(el.seeking, true);
    assert.deepEqual(calls.find((c) => c[0] === 'seek'), ['seek', 40]);
    handler({ type: 'seeked', position: 40 });
    assert.equal(el.seeking, false);
    assert.equal(el.currentTime, 40);
    el.playbackRate = 1.5;
    el.volume = 5; // clamps to 1
    el.muted = true;
    assert.deepEqual(calls.filter((c) => ['rate', 'volume', 'muted'].includes(c[0])), [['rate', 1.5], ['volume', 1], ['muted', true]]);
    assert.equal(el.webkitAudioDecodedByteCount, undefined, 'watchdog must never fire while native plays');
    // pause from outside (headset / notification / audio focus)
    handler({ type: 'state', playing: false, userPaused: true });
    assert.equal(el.paused, true);
    handler({ type: 'state', playing: true });
    assert.equal(el.paused, false, 'external play is mirrored');
    handler({ type: 'ended' });
    assert.equal(el.ended, true);
    assert.equal(el.currentTime, 120.5);
    handler({ type: 'error', kind: 'no-decoder', codec: 'video/hevc', message: 'boom' });
    assert.equal(el.error.code, 4);
    assert.ok(calls.some((c) => c[0] === 'nativeError' && c[1] === 'no-decoder'));
    // writing a normal src hands the element back and releases native
    el.src = 'blob:retry';
    assert.equal(Object.prototype.hasOwnProperty.call(el, 'currentTime'), false, 'shadow properties removed');
    assert.equal(el.src, 'blob:retry');
    assert.ok(calls.some((c) => c[0] === 'release'));
    assert.equal(handler, null, 'event subscription removed');
    assert.equal(shim.isInstalled(), false);
  });

  await runTest('Media engine: chooses engine, falls back once, reports native load failure, silent-audio switch', async () => {
    const { createMediaEngine } = await import(pathToFileURL(path.join(ROOT, 'js/core/media-engine.js')).href);
    class FakeMedia extends EventTarget {
      constructor() { super(); this.paused = false; this.muted = false; this.volume = 1; this.currentTime = 7; this.webkitAudioDecodedByteCount = 0; }
      pause() { this.paused = true; }
      removeAttribute() {}
      load() {}
    }
    const mk = (over = {}) => {
      const el = new FakeMedia();
      const log = [];
      const notes = [];
      let loadResult = over.loadResult ?? true;
      const native = {
        available: () => over.available ?? true,
        load: async (spec) => { log.push(['load', spec]); return loadResult; },
        play() {}, pause() {}, seek() {}, setRate() {}, setVolume() {}, setMuted() {}, setLoop() {},
        release: () => log.push(['release']),
        onEvent: () => () => {},
      };
      const engine = createMediaEngine({ mediaEl: el, nativeBridge: native, storage: null, notify: (m, e) => notes.push([m, e]), onEngineChange: (e) => log.push(['engine', e]) });
      return { el, engine, log, notes };
    };
    const tr = (name, uri = 'content://m/1') => ({ key: name, fileName: name, uri });
    let t = mk();
    assert.equal(t.engine.chooseFor(tr('song.mp3')), 'element');
    assert.equal(t.engine.chooseFor(tr('movie.avi')), 'native');
    assert.equal(t.engine.chooseFor(tr('movie.avi', '')), 'element');
    t = mk({ available: false });
    assert.equal(t.engine.chooseFor(tr('movie.avi')), 'element');
    assert.equal(await t.engine.useNative(tr('movie.avi')), false, 'cannot use native when it is not available');
    // element failure -> native once
    t = mk();
    assert.equal(await t.engine.fallbackAfterElementFailure(tr('weird.mkv')), true);
    assert.equal(t.engine.isNative(), true);
    assert.equal(t.log.find((l) => l[0] === 'load')[1].startMs, 7000, 'resumes where the element stopped');
    t.engine.useElement();
    assert.equal(t.engine.isNative(), false);
    assert.equal(await t.engine.fallbackAfterElementFailure(tr('weird.mkv')), false, 'only one fallback attempt per track');
    // native load fails -> element restored and never retried natively
    t = mk({ loadResult: false });
    assert.equal(await t.engine.useNative(tr('movie.avi')), false);
    assert.equal(t.engine.isNative(), false);
    assert.equal(t.engine.chooseFor(tr('movie.avi')), 'element');
    // silent audio on the element -> native
    t = mk();
    assert.equal(await t.engine.checkSilentAudio(tr('film.mkv'), 0.4), false);
    assert.equal(await t.engine.checkSilentAudio(tr('film.mkv'), 2), true);
    assert.equal(t.engine.isNative(), true);
    // audio that decodes normally never switches
    t = mk();
    t.el.webkitAudioDecodedByteCount = 99999;
    assert.equal(await t.engine.checkSilentAudio(tr('film.mkv'), 5), false);
  });

  await runTest('Bridge native API + picture rect: JSON contract, clamping, never throws; geometry matches object-fit', async () => {
    const bridge = await import(pathToFileURL(path.join(ROOT, 'js/core/desktop-bridge.js')).href);
    const rect = await import(pathToFileURL(path.join(ROOT, 'js/core/native-video-rect.js')).href);
    const sent = [];
    const fake = {
      nativePlayerAvailable: () => true,
      nativeCall: (method, json) => { sent.push([method, JSON.parse(json)]); return method === 'load' ? '{"ok":true}' : '{"ok":true,"audio":[],"text":[]}'; },
    };
    const listeners = new Map();
    const api = bridge.createNativePlayerApi(() => fake, listeners);
    assert.equal(api.available(), true);
    assert.equal(await api.load({ uri: 'content://a/1', name: 'a.ac3', startMs: 1234.7, autoPlay: true }), true);
    assert.deepEqual(sent[0], ['load', { uri: 'content://a/1', name: 'a.ac3', mime: '', startMs: 1235, autoPlay: true }]);
    api.seek(12.3456);
    api.setVolume(9);
    api.setRate(0.01);
    api.setRect({ x: 1, y: 2, w: 300, h: 200 }, 2.5, { x: 5, y: 6, w: 10, h: 11 });
    assert.deepEqual(sent.slice(1).map((c) => c[0]), ['seek', 'setVolume', 'setRate', 'setRect']);
    assert.equal(sent[1][1].ms, 12346);
    assert.equal(sent[2][1].volume, 1);
    assert.equal(sent[3][1].rate, 0.25);
    assert.deepEqual(sent[4][1], { x: 1, y: 2, w: 300, h: 200, cx: 5, cy: 6, cw: 10, ch: 11, dpr: 2.5 });
    // never throws on a broken or missing native object
    const broken = bridge.createNativePlayerApi(() => ({ nativeCall: () => { throw new Error('boom'); } }), listeners);
    assert.equal(broken.play().ok, false);
    assert.equal(broken.available(), false);
    assert.equal(bridge.createNativePlayerApi(() => null, listeners).play().ok, false);
    // events: JSON strings and objects both accepted, unsubscribe works
    const got = [];
    const off = api.onEvent((e) => got.push(e));
    for (const cb of listeners.get('native-player')) { cb('{"type":"ready"}'); cb({ type: 'ended' }); cb('not json'); }
    assert.deepEqual(got.map((e) => e.type), ['ready', 'ended']);
    off();
    assert.equal(listeners.get('native-player').size, 0);
    // geometry
    const box = { x: 0, y: 100, w: 400, h: 300 };
    const contain = rect.computePictureRect(box, 1920, 1080, 'contain');
    assert.equal(Math.round(contain.w), 400);
    assert.equal(Math.round(contain.h), 225);
    assert.equal(Math.round(contain.y), 138, 'letterboxed vertically centred');
    const cover = rect.computePictureRect(box, 1920, 1080, 'cover');
    assert.equal(Math.round(cover.h), 300);
    assert.ok(cover.w > 400);
    assert.deepEqual(rect.computePictureRect(box, 1920, 1080, 'fill'), box);
    assert.deepEqual(rect.computePictureRect(box, 0, 0, 'contain'), box, 'unknown size -> whole box');
    const placed = rect.computeSurfacePlacement({ mediaBox: { x: -100, y: 100, w: 800, h: 600 }, frameBox: box, videoW: 4, videoH: 3, objectFit: 'contain' });
    assert.deepEqual(placed.clip, { x: 0, y: 100, w: 400, h: 300 }, 'zoomed picture is clipped to its frame');
  });

  await runTest('Startup update check: silent, throttled, ask-first, Later hides the version', () => {
    const app = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(app.includes('runStartupUpdateCheck'), 'startup check missing');
    assert.ok(/UPDATE_AUTO_INTERVAL_MS = 6 \* 60 \* 60 \* 1000/.test(app), 'startup check must be limited to every 6 hours');
    assert.ok(app.includes("state.updateSilent && (status === 'checking'"), 'silent check must not toast checking/up-to-date/error');
    assert.ok(app.includes('readDismissedUpdateVersion()'), 'Later must hide the dismissed version');
    assert.equal(/downloadUpdate\(\)/.test(app.slice(app.indexOf('async function runStartupUpdateCheck'), app.indexOf('async function triggerUpdateCheck'))), false, 'startup check must never download by itself');
  });

  await runTest('Native engine wiring: opt-in Kotlin, no silent catches, fallbacks hooked into the player', () => {
    const app = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(app.includes('mediaEngine.chooseFor(engineTrack)'), 'loadTrackByKey must ask the engine which player to use');
    assert.ok(app.includes('mediaEngine.fallbackAfterElementFailure'), 'element errors must try the native player first');
    assert.ok(app.includes('.checkSilentAudio('), 'silent-audio watchdog must be wired');
    assert.ok(app.includes('forcePseudoFullscreen'), 'native video must not use the DOM Fullscreen API');
    assert.equal(/catch\s*\{\s*\}/.test(app), false);
    const script = fs.readFileSync(path.join(ROOT, 'desktop/scripts/configure-android.cjs'), 'utf8');
    assert.ok(script.includes("process.env.AAZ_MEDIA3 === '1'"), 'Media3 must stay opt-in');
    const releaseYml = fs.readFileSync(path.join(ROOT, '.github/workflows/release.yml'), 'utf8');
    assert.ok(/AAZ_MEDIA3: '1'/.test(releaseYml), 'release workflow must build the Android APK with the native player');
    const ffmpegCoord = script.match(/media3-ffmpeg-decoder:\$\{v\}\+1/);
    assert.ok(ffmpegCoord && script.includes("'1.8.0'"), 'FFmpeg decoder version must match a published artifact (1.8.0+1)');
    assert.ok(script.includes('arm64-v8a'), 'FFmpeg native libs must be arm64-only');
    for (const f of ['desktop/android-native/AazNativeEngine.kt', 'desktop/android-native/media3/AazNativePlayer.kt']) {
      assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} missing`);
    }
    const kt = fs.readFileSync(path.join(ROOT, 'desktop/android-native/MainActivity.kt'), 'utf8');
    assert.ok(kt.includes('AazNativeEngineLoader.create') && kt.includes('fun nativeCall') && kt.includes('fun nativePlayerAvailable'), 'MainActivity must expose the native entry points');
    const player = fs.readFileSync(path.join(ROOT, 'desktop/android-native/media3/AazNativePlayer.kt'), 'utf8');
    for (const needle of ['EXTENSION_RENDERER_MODE_ON', 'setHandleAudioBecomingNoisy(true)', 'setVideoSurfaceView', 'ERROR_CODE_DECODER_INIT_FAILED', 'ERROR_CODE_PARSING_CONTAINER_UNSUPPORTED', 'onCues', 'TrackSelectionOverride']) {
      assert.ok(player.includes(needle), `AazNativePlayer must contain ${needle}`);
    }
  });

  // 40. Arabic init regression: Phase 3 UI must apply translations during startup, not only on language toggle
  await runTest('Arabic init: phase3 applyTranslations runs at startup (Scan Device/Library/Player localized on fresh load)', () => {
    const p3 = fs.readFileSync(path.join(ROOT, 'js/ui/phase3-controller.js'), 'utf8');
    const bindIdx = p3.indexOf('bindEvents();');
    const retIdx = p3.lastIndexOf('return {');
    assert.ok(bindIdx !== -1 && retIdx !== -1, 'phase3 factory structure must be locatable');
    const initRegion = p3.slice(bindIdx, retIdx);
    assert.ok(initRegion.includes('applyTranslations();'), 'applyTranslations() must run during phase3 init (fresh Arabic load must localize p3 strings)');
    // Arabic strings must exist for the mobile shell keys that previously stayed English
    for (const key of ['libScanDevice', 'navPlayer', 'tabLibrary']) {
      const arMatch = p3.match(new RegExp('ar:[\\s\\S]*?' + key + ": '([^']+)'"));
      assert.ok(arMatch, key + ' must have an Arabic translation');
      assert.ok(/[\u0600-\u06FF]/.test(arMatch[1]), key + ' Arabic translation must contain Arabic script');
    }
    // index.html p3-i18n hooks must exist for the mobile scan button
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(indexHtml.includes('data-p3-i18n="libScanDevice"'), 'mobile scan button must carry the p3 i18n hook');
  });

  await runTest('Artwork cache: de-duplicates requests, bounds entries, validates data URLs, and clears', async () => {
    let calls = 0;
    const cache = artworkCacheMod.createArtworkCache(async (source) => {
      calls += 1;
      return source === 'good' ? 'data:image/png;base64,AAAA' : 'javascript:alert(1)';
    }, { maxEntries: 2 });
    const pair = await Promise.all([cache.get('k1', 'good'), cache.get('k1', 'good')]);
    assert.equal(pair[0], 'data:image/png;base64,AAAA');
    assert.equal(pair[1], pair[0]);
    assert.equal(calls, 1, 'concurrent lookups should share one native request');
    assert.equal(await cache.get('k2', 'bad'), null, 'unsupported data URLs must be rejected');
    await cache.get('k3', 'good');
    assert.equal(cache.size(), 2, 'LRU cache must stay within its configured bound');
    cache.clear();
    assert.equal(cache.size(), 0);
  });

  await runTest('Lyrics: parses LRC timestamps, offsets, multi-time lines, and plain text', async () => {
    const lyricsSource = fs.readFileSync(path.join(ROOT, 'js/modules/lyrics-panel.js'), 'utf8');
    assert.ok(lyricsSource.includes('toggle.hidden = false'), 'lyrics entry point must remain available without an active audio track');
    assert.ok(!lyricsSource.includes('if (!audioTrack && !panel.hidden) close()'), 'opening lyrics must not instantly close for empty or video selections');
    const parsed = lyricsPanelMod.parseLyricsText('[offset:-500]\n[00:01.00][00:02.50]First line\n[00:04.2]Second line');
    assert.equal(parsed.timed, true);
    assert.equal(parsed.lines.length, 3);
    assert.equal(parsed.lines[0].time, 0.5);
    assert.equal(parsed.lines[1].time, 2);
    assert.equal(parsed.lines[2].time, 3.7);
    const plain = lyricsPanelMod.parseLyricsText('Line one\nLine two');
    assert.equal(plain.timed, false);
    assert.equal(plain.lines.length, 2);
    const malformed = lyricsPanelMod.parseLyricsText('[99:88]bad time\\n[ar:Arabic title]\\n[00:05.00]valid');
    assert.equal(malformed.lines.length, 1, 'invalid timestamps and LRC metadata must be ignored');
    assert.equal(malformed.lines[0].time, 5);
    const mixed = lyricsPanelMod.parseLyricsText('stray header line\n[00:03.00]timed line');
    assert.equal(mixed.timed, true);
    assert.equal(mixed.lines.length, 1, 'untimed lines in a timestamped file must not join the timeline');
    assert.equal(mixed.lines[0].time, 3);
  });


  await runTest('Theme visuals remain when Motion is disabled and fullscreen UI follows active theme', () => {
    const themeCss = fs.readFileSync(path.join(ROOT, 'css/themes.css'), 'utf8');
    const stylesCss = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
    const appSource = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(themeCss.includes(':root[data-skin="winter"] #playPauseBtn'), 'Winter play control must have a static theme identity');
    assert.ok(themeCss.includes(':root[data-skin="winter"] .transport-dock{'), 'Winter transport surface must retain its static appearance');
    assert.ok(themeCss.includes(':root[data-skin="winter"] .range-input::-webkit-slider-thumb'), 'theme-specific range thumb styling must not depend on Motion');
    assert.ok(!stylesCss.includes('cursor: none !important;') && !themeCss.includes('cursor: none !important;'), 'theme and fullscreen rules must not hide the native pointer');
    const motionSource = fs.readFileSync(path.join(ROOT, 'js/modules/theme-motion.js'), 'utf8');
    assert.ok(!motionSource.includes('host.hidden'), 'turning Motion off must freeze the world, never remove the theme artwork');
    assert.ok(motionSource.includes('fx.hidden = !active'), 'only the particles are dropped when Motion is off');
    assert.ok(stylesCss.includes('var(--bg-surface-elevated) 88%, transparent'), 'fullscreen toolbar must use active theme surface tokens');
    assert.ok(appSource.includes('syncLyricsFullscreenPlacement') && appSource.includes("new Event('aaz-fullscreen-state')") && appSource.includes('(state.electronFsFallback ? el.mediaStage : null)'), 'lyrics controls must follow DOM and pseudo fullscreen changes');
  });

  await runTest('Theme catalog: retired skins migrate to the closest current world', async () => {
    const catalog = await import(pathToFileURL(path.join(ROOT, 'js/modules/themes-catalog.js')).href);
    assert.equal(catalog.sanitizeSkin('egyptian'), 'egyptian');
    assert.equal(catalog.sanitizeSkin('arcade'), 'retro95');
    assert.equal(catalog.sanitizeSkin('brutalist'), 'editorial');
    assert.equal(catalog.sanitizeSkin('blueprint'), 'cyber');
    assert.equal(catalog.sanitizeSkin('pebble'), 'clay');
    assert.equal(catalog.sanitizeSkin(' ARCADE '), 'retro95');
    assert.equal(catalog.sanitizeSkin('not-a-skin'), catalog.DEFAULT_SKIN);
    assert.equal(catalog.sanitizeSkin(null), catalog.DEFAULT_SKIN);
    for (const target of Object.values(catalog.LEGACY_SKIN_MAP)) {
      assert.ok(catalog.SKIN_IDS.has(target), `legacy target ${target} must be a live skin`);
    }
  });

  await runTest('Theme worlds: every theme owns a scene, a pointer and music reaction', async () => {
    const motion = await import(pathToFileURL(path.join(ROOT, 'js/modules/theme-motion.js')).href);
    assert.equal(motion.MOTION_STORAGE_KEY, 'aaz_theme_motion_v1');
    assert.equal(motion.sanitizeThemeMotion('off'), false);
    assert.equal(motion.sanitizeThemeMotion('on'), true);
    assert.ok(motion.createThemeMotionController, 'theme motion controller must be exported');
    const motionSource = fs.readFileSync(path.join(ROOT, 'js/modules/theme-motion.js'), 'utf8');
    const worldCss = fs.readFileSync(path.join(ROOT, 'css/world.css'), 'utf8');
    const lineCss = fs.readFileSync(path.join(ROOT, 'css/world-line.css'), 'utf8');
    const scenesSource = fs.readFileSync(path.join(ROOT, 'js/modules/theme-scenes.js'), 'utf8');
    const cursorCss = fs.readFileSync(path.join(ROOT, 'css/cursors.css'), 'utf8');
    const appSource = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const ids = themesCatalog.SKINS.map((skin) => skin.id).sort();
    assert.deepEqual([...motion.THEME_MOTION_IDS].sort(), ids, 'every catalog theme must have a motion identity');
    assert.deepEqual([...motion.THEME_WORLDS].sort(), ids, 'every catalog theme must have a hand-built scene');
    assert.ok(motionSource.includes('mount.insertBefore'), 'the world must mount inside the media stage');
    assert.ok(appSource.includes("mount:document.querySelector('.media-stage')"), 'the player must hand the media stage to the world');
    assert.ok(appSource.includes('onLevel:') && appSource.includes("root.style.setProperty('--audio-bass'"), 'audio level must drive the world');
    assert.ok(fs.readFileSync(path.join(ROOT, 'js/modules/visualizer.js'), 'utf8').includes('onLevel({'), 'the visualizer must publish its level');
    assert.ok(html.includes('./css/world-line.css'), 'the line-art layer must be linked');
    assert.ok(/fill:\s*none/.test(lineCss), 'theme scenes must be stroke-only line art');
    assert.ok(!/#[0-9a-f]{6}/i.test(scenesSource), 'scene markup must not hardcode its own colours');
    assert.ok(!/\.w-(sun|palm|sky|temple|pyramids)\b/.test(worldCss), 'the old filled scenes must be gone from world.css');
    for (const id of ids) {
      assert.ok(new RegExp(`\\b${id},|${id}:`).test(scenesSource), `theme-scenes.js must draw the ${id} scene`);
      const selector = id === 'foliage' ? ':root:not([data-skin]), :root[data-skin="foliage"]' : `:root[data-skin="${id}"]`;
      assert.ok(cursorCss.includes(selector), `cursors.css must give ${id} its own pointer`);
    }
    assert.ok(!/cursor:\s*none/.test(worldCss + cursorCss), 'theme art must never hide the native pointer');
    assert.ok(html.includes('id="lyricsToggleBtn"') && html.indexOf('id="lyricsToggleBtn"') > html.indexOf('class="dock-right"'), 'lyrics button must live in the transport dock');
  });

  await runTest('Library metadata: rescans keep known tags and never write undefined', () => {
    const lib = fs.readFileSync(path.join(ROOT, 'js/modules/library-manager.js'), 'utf8');
    assert.ok(lib.includes('known !== undefined'), 'metadata restore must skip unknown cached fields');
    const phase3 = fs.readFileSync(path.join(ROOT, 'js/ui/phase3-controller.js'), 'utf8');
    assert.ok(phase3.includes('const artworkSource = item.fullPath || item.artworkPath;'), 'embedded artwork must read the media file, not a sidecar image');
  });

  await runTest('Mini Player sizing: XL preset and bounded saved geometry', () => {
    const phase3 = fs.readFileSync(path.join(ROOT, 'js/ui/phase3-controller.js'), 'utf8');
    const layout = fs.readFileSync(path.join(ROOT, 'js/modules/window-layout.js'), 'utf8');
    assert.ok(phase3.includes("{ label: 'XL', width: 800, height: 450 }"));
    assert.ok(layout.includes('Math.min(960, Math.max(320'));
  });

  await runTest('Preview APK installs beside the stable app and cannot self-update', () => {
    const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/ui-preview.yml'), 'utf8');
    assert.ok(workflow.includes('AAZ_ANDROID_APP_ID: com.aaz.player.preview'), 'the preview must install under its own application id');
    assert.ok(workflow.includes('node desktop/scripts/prepare-preview.cjs'), 'the preview step must run before the Android project is generated');
    assert.ok(workflow.includes('com.aaz.player.preview') && workflow.includes('must never share the stable application id'), 'the build must fail if the preview reuses the stable id');
    const prepare = fs.readFileSync(path.join(ROOT, 'desktop/scripts/prepare-preview.cjs'), 'utf8');
    assert.ok(prepare.includes("preview: true") && prepare.includes("repo: ''"), 'the preview compile-time updater config must carry no release repo');
    const configure = fs.readFileSync(path.join(ROOT, 'desktop/scripts/configure-android.cjs'), 'utf8');
    assert.ok(configure.includes('aaz_preview_build'), 'the Android updater needs a preview flag');
    assert.ok(configure.includes('AAZ_ANDROID_APP_ID') && configure.includes('applicationId'), 'the preview id must be applied to build.gradle.kts');
    assert.ok(configure.includes('AAZ_APP_LABEL'), 'the preview needs its own launcher label');
    const updater = fs.readFileSync(path.join(ROOT, 'desktop/android-native/AazUpdater.kt'), 'utf8');
    assert.ok(updater.includes('isPreviewBuild()') && updater.includes('"preview"'), 'the Android updater must answer "preview" and refuse download/install');
    const rust = fs.readFileSync(path.join(ROOT, 'desktop/src-tauri/src/lib.rs'), 'utf8');
    assert.ok(rust.includes('fn is_preview_build()') && rust.includes('preview: bool'), 'the Rust updater must know it is a preview build');
    const app = fs.readFileSync(path.join(ROOT, 'js/app/player-app.js'), 'utf8');
    assert.ok(app.includes("res?.status === 'preview'") && app.includes('updatePreviewHint'), 'the app must explain that preview updates are off');
  });

  await runTest('Lyrics: online lookup picks the right version and the panel handles RTL', async () => {
    const lyricsPanelMod = await import(pathToFileURL(path.join(ROOT, 'js/modules/lyrics-panel.js')).href);
    const { pickLyricsCandidate } = lyricsPanelMod;
    const results = [
      { trackName: 'Tamally Maak', duration: 269, syncedLyrics: '[00:40.41] Tamally maak\n[00:47.57] We law hata' },
      { trackName: 'Tamally Maak', duration: 244, plainLyrics: 'تملي معاك\nفي قلبي هواك' },
      { trackName: 'Tamally Maak', duration: 500, syncedLyrics: '[00:01.00] wrong length' },
    ];
    const near = pickLyricsCandidate(results, 268);
    assert.ok(near && near.synced, 'a synced version that matches the track length must win');
    assert.ok(near.text.includes('[00:40.41]'), 'the synced LRC text is what gets loaded');
    const plainOnly = pickLyricsCandidate([results[1]], 244);
    assert.equal(plainOnly.synced, false, 'plain lyrics are used when no synced version exists');
    assert.ok(plainOnly.text.includes('تملي معاك'));
    assert.equal(pickLyricsCandidate([], 200), null);
    assert.equal(pickLyricsCandidate([{ duration: 10 }], 10), null, 'entries without lyrics are ignored');
    const noDuration = pickLyricsCandidate(results, null);
    assert.ok(noDuration && noDuration.synced, 'without a duration the synced version still wins');

    const panel = fs.readFileSync(path.join(ROOT, 'js/modules/lyrics-panel.js'), 'utf8');
    assert.ok(panel.includes("p.dir = 'auto'"), 'each lyric line must take its own direction so Arabic reads right-to-left');
    assert.ok(panel.includes('https://lrclib.net/api/search'), 'the lookup must query a real lyrics service');
    assert.ok(panel.includes('AbortController') && panel.includes('8000'), 'the lookup must time out instead of hanging');
    assert.ok(panel.includes('openBrowserSearch(track)'), 'the browser search stays as the fallback when nothing is found');
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
