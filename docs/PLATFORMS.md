# One repo, two shells — platform architecture / بنية المنصتين

**الخلاصة بالعربي:** مش هنقسم الريبو لنصين منفصلين (APK لوحده وديسكتوب لوحده). التقسيم لريبوهين معناه إن كل إصلاح
في المشغّل أو الثيمات أو الفيجوالايزر أو القوائم لازم يتعمل مرتين وبيتفرق الكودين مع الوقت. الأفضل: **ريبو واحد، نواة مشتركة،
وطبقة لكل منصة** (ديسكتوب / أندرويد) وبناء منفصل لكل واحدة. اللي اتعمل دلوقتي هو الخطوة الأولى، والباقي مراحل جاية.

## Why not two repositories

Roughly 85% of Hamza is shared: playback engine, queue/library, storage & backups, themes (16 skins), i18n/RTL,
visualizers, subtitles. Two repos would double every fix and drift apart. The things that really differ are small and
well-defined:

| Desktop (Windows / Tauri) | Android (Tauri Android + Kotlin) |
|---|---|
| Tab shell, split view, menu bar, window controls, mini player | Single full-screen player, bottom navigation, bottom sheets |
| Keyboard shortcuts, right-click menus, hover, drag & drop | Touch gestures, long-press sheets, pinch-to-zoom on the video only |
| NSIS installer, updater signing, file associations | APK signing, foreground playback service, PiP, cast helper, SAF |

## Target layout (phased)

```
core/            shared: playback, queue, storage, themes, i18n, visualizer, subtitles, playlists
platforms/
  desktop/       workspace shell, split view, shortcuts, window-layout, tauri.conf (Windows)
  android/       android-rules, video-zoom, sheets, mobile-gestures, Kotlin, tauri android config
```

* **Phase 1 — done in 1.12.0:** all Android behaviour is isolated behind one switch (`html.is-android-rules`,
  `js/core/android-rules.js`, `js/modules/video-zoom.js`, `desktop/android-native/*`) and enforced by tests.
* **Phase 2 — next:** build two bundles from the same source with a build-time constant
  (`vite build --mode android` / `--mode desktop`, `__PLATFORM__`). The Android bundle drops the tab shell, split view,
  menu bar and keyboard-shortcut code (smaller APK, fewer ways to get desktop behaviour); the desktop bundle drops touch
  gestures. `index.html` stays one file; platform parts are loaded with guarded dynamic `import()`.
* **Phase 3 — later:** split the 9,000-line `js/app/player-app.js` into `core/` + `platforms/*` modules, move the
  platform folders, and give each platform its own CI job and release asset names.

Phase 2 and 3 change how the app is built, so they should land as their own reviewed releases, each tested on a real
device — not mixed with behaviour changes.
