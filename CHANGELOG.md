# Changelog / سجل التغييرات

All notable changes to **همزة** are documented in this file.

---

## [2.0.2] - 2026-12-30

### همزة لويندوز

- اختر «استعادة كل التبويبات» عند إعادة فتح همزة لاسترجاع القوائم ومواضع التشغيل والعودة إلى التبويب الأخير. تبقى التبويبات الأخرى متوقفة. يمكنك اختيار مجلد أي تبويب يحتاج إلى إذن من داخله.
- إذا كنت قد ثبّتَّ النسخة الأولى من 2.0.2، نزّل المثبّت مجددًا من هذه الصفحة لتفعيل استعادة التبويبات. لا يظهر تحديث تلقائي عند ثبات رقم الإصدار.
- استخدم «تحديث من المجلد» في قائمة التشغيل الحالية أو بجوار اسم القائمة المحفوظة لإضافة المقاطع الجديدة وإزالة المقاطع التي لم تعد في المجلد. يظل المقطع الحالي في موضعه إذا كان متاحًا.
- يفتح الشريط الجانبي على قائمة التشغيل عند أول استخدام. تتشارك التبويبات حالة الشريط والقسم المختار ويتذكّرها البرنامج عند إعادة فتحه.
- يظهر اسم الناشر في تطبيقات ويندوز المثبتة باسم **أحمد أشرف زُرعه**.

### Windows x64

- Restore all tabs from the previous session, including the active tab, queues and playback positions. Background tabs stay paused.
- Already using the first build of 2.0.2? Download this installer again to get tab restoration. Automatic updates only detect higher version numbers.
- Refresh an open folder or a saved folder playlist in place. Keep the order of surviving tracks and continue playing the current file when available.
- The sidebar starts open on Queue and remembers your selection across tabs and restarts.
- Updated the publisher shown in Windows Installed apps.

## [2.0.1] - 2026-12-17

### همزة لويندوز

- صُحّح الاسم إلى **همزة** في الواجهة والمثبّت واختصارات ويندوز. إذا ثبّتت النسخة السابقة من 2.0.1 فحمّل المثبّت المصحح يدوياً، لأن رقم الإصدار لم يتغيّر.

- نزّل **Hamza-Setup-2.0.1.exe** وثبّت البرنامج من جديد. صدّر نسخة احتياطية قبل إزالة النسخة السابقة، واترك خيار حذف بيانات التطبيق دون تحديد. قد تحتاج إلى اختيار مجلد الوسائط مجدداً.
- اختر التثبيت لحسابك أو لجميع المستخدمين. يظهر المشغل في «فتح باستخدام» والتطبيقات الافتراضية دون تغيير اختيارك الحالي.
- يتحقق المثبّت من إمكانية الكتابة قبل نسخ الملفات. يتحقق المشغل من توقيع التحديث وإصداره واسمه وبصمته.
- تحسين التعامل مع تلف البيانات وفشل حفظ الاختصارات ومسح أغلفة الألبومات.

### Windows x64

This installer corrects the name to **همزة** without changing the version. Download it manually if you already installed 2.0.1. Export a backup before removing the previous version. Leave the option to remove app data unchecked. Import the backup and reselect media folders if prompted.

- Per-user and all-users installation, Open With and Default Apps registration for audio, video and playlists.
- Strictly signed update metadata, background verification, safer recovery and shortcut saving.
- Windows builds use the checked-in sources directly with locked dependencies.

---

## [2.0.0] - 2026-12-16

**همزة 2.0.0 لويندوز**

- يظهر اسم «همزة» في برنامج التثبيت وقائمة ابدأ واختصار سطح المكتب وقائمة التطبيقات.
- يبحث المشغّل عن التحديثات عند فتحه، ويمكنك البحث يدوياً من الإعدادات. إذا كان الإصدار الأحدث يفتقد مثبّت ويندوز، يظهر خطأ عند البحث اليدوي.
- يحتفظ المشغّل بمعرّف بيانات الإصدار 1.2.0 وبأدوات الصوت والترجمة والتخطيط القابل للتخصيص. يظل اسم ملف التحديث متوافقاً مع ذلك الإصدار.
- لمن ثبّت معاينة 2.0.3، يُرجى تثبيت 2.0.0 يدوياً لأن رقم المعاينة أعلى.

## [1.2.0] - 2026-12-15

أول إصدار منشور بواجهة **Hamza Studio**: نفس مشغّل همزة المحلي للصوت والفيديو على ويندوز، بالواجهة الجديدة كاملة، في مثبّت مستقل يعمل بجانب الإصدار السابق `1.16.0` دون أن يستبدله.

- الواجهة الجديدة: عوالم الثيمات الخطية، شريط نقل واحد، مكتبة وبحث، ولوحة كلمات وترجمة.
- محرك صوت أوضح: مسار توافق FFmpeg للملفات التي يرفضها WebView، ومخرجات صوت متعددة، وإصلاح اختياري لقناة صوت واحدة.
- كلمات وترجمة: اتجاه صحيح للنص العربي، وبحث داخل التطبيق عبر LRCLIB بعد موافقة صريحة، ورسائل واضحة عند تعذّر الوصول.
- استقرار: حفظ موضع التشغيل دون إعادة كتابة المكتبة، وتقارير أخطاء بدل الفشل الصامت، ومعالجة الملفات التالفة دون إسقاط التشغيل.
- الحزمة: مثبّت NSIS موقّع بـ Minisign ومعه SHA-256، وأدوات الوسائط مضمّنة داخل المثبّت.

## [1.16.0] - 2026-12-05

### Added
- Rebuilt the theme worlds as restrained line art: 17 inline-SVG scenes drawn with thin strokes in two or three of each theme's own colours on the near-black canvas, with one slow motion per world. The Egyptian world is temple columns on both sides with cartouches of drawn hieroglyphs (ankh, eye of Horus, water, bird, reed, scarab, sun disc, seated figure) and hieroglyph lintel bands, with no pyramids.
- Every line world carries a soft glow of its own colour that lifts on hover and focus, plus a pointer spotlight that follows the mouse and, on phones, a finger drag across the stage.
- Lyrics can now be found inside the app: the panel looks the current title and artist up on lrclib.net, prefers a time-synced `.LRC` version that matches the track length, and falls back to the existing browser search when nothing is found.
- Lyrics lines take their own text direction, so Arabic lyrics read right-to-left inside an English interface, and the highlight still follows playback in both directions.

### Changed
- Retired theme styles (Arcade, Brutalist, Blueprint, Pebble) now migrate to the closest current world instead of silently resetting anyone to the default theme; their dead stylesheet rules are gone.
- The lyrics button sits in the transport dock, follows the active theme and the interface language, and keeps working for video and for an empty queue.

### Fixed
- Turning Motion off, or a phone asking for reduced motion, no longer removes the theme artwork entirely: the world now stays on screen and freezes, with only the moving particles dropped.
- Timestamped `.LRC` files no longer let an untimed header line take the highlight at the start of the track.
- Removed six bridge methods that called Android player commands which no longer exist; Android playback goes through the native Media3 bridge only.
- Winter hero text contrast, and duplicated lyrics labels in the settings panel.

### Build
- Preview APKs now install beside the stable app under their own application id with isolated data, and carry no production update feed on either engine.

---

## [1.15.0] - 2026-12-04

### Added
- Added a dedicated lyrics and translation panel with static text, synchronized `.LRC` playback, local per-track saving, manual `.LRC`/`.TXT` loading, and embedded lyrics reading from authorized desktop audio files.
- Added an explicit browser-search action using the current track title/artist; no lyrics are fetched automatically from third-party sites.
- Expanded the visual catalog with four seasonal themes and the Ancient Egyptian Civilization style, each with dedicated dark and light palettes.
- Expanded the media-library metadata model with artist, album, genre, year, track number, artwork reference, codec, bitrate, and sample rate fields.
- Added desktop-side audio tag probing through Lofty for title, artist, album, genre, recording year, track number, duration, bitrate, and sample rate during selected-folder scans.
- Added lazy embedded album-art extraction and display in the desktop media library, with strict image-signature validation and a bounded in-memory cache.
- Added artist/album/year sorting and metadata-aware search/display in the library, with known metadata preserved across folder rescans.
- Added Android MediaStore audio artist, album, year, track-number, and album-art URI metadata, plus a permission-backed, bounded album-art reader for MediaStore album-art URIs.
- Added fixed-row virtual rendering for large desktop media-library lists to reduce DOM work while scrolling.

### Changed
- Curated Theme Studio from 21 to 17 distinct styles: removed Game Boy LCD, Botanical Pebble, CAD Blueprint, and Neo-Brutalist Pop; retained Soft Toy Clay; renamed the glass theme to Aura Glass; and refined Hi-Fi Stereo.
- Rebuilt theme motion as a layered, pointer-reactive system with theme-specific ambient movement, interactive hover feedback, a theme-aware desktop cursor, and transport-bar styling; Winter now has a moving snow-globe light field and snowfall.
- Reworked the Android Theme Studio grid and labels, and centered the fullscreen toolbar within display safe areas in portrait and landscape.
- Added automatic CI coverage for stacked `release/**` candidate branches and pull requests, so release-phase branches receive the same frontend, Rust, and Android checks.

### Fixed
- Corrected the Arabic product name to **همزة** (Heh, U+0647) throughout user-visible Windows, Android, installer, metadata, and application UI surfaces. The misspelling shipped in v1.14.1 is retained only in historical release notes.
- Windows installer upgrades remove the incorrectly named shortcuts from v1.14.1 and create the correctly named همزة shortcuts without changing the stable product name, executable, install directory, or package identifier.
- Saved-playlist folder scans now require an existing folder grant or an explicit native folder-picker selection; imported backup paths are no longer read silently.
- Playlist import path inspection is restricted to files under the user-selected playlist folder or previously granted locations, using canonical paths to block traversal and symlink escapes.
- Android LAN casting now accepts only readable, user-granted `content://` media URIs; arbitrary filesystem paths and link-local metadata targets are blocked.
- Android local content streaming uses a bounded worker pool and closes rejected clients; snapshot imports are capped at 32 MB, checked for a valid PNG signature, and failed pending MediaStore rows are cleaned up.
- Android snapshot filenames preserve the Arabic product name using Unicode-safe filename handling.
- Hardened the Android WebView by disabling direct file/content URI access and mixed content, enabling Safe Browsing, and validating JavaScript bridge callback IDs, content URIs, JSON/path-list sizes, export sizes, and DLNA arguments.


---

## [1.14.1] - 2026-12-04

### Added
- **Automatic update check on startup** (Windows and Android). About 6 seconds after launch the app checks GitHub Releases silently. It shows the existing update banner only when a newer version exists, and says nothing when it is up to date or offline. It runs once per launch and at most every 6 hours, never downloads without a tap, and **Later** hides that version until a newer one appears. The manual *Check for Updates* flow is unchanged.
- **Volume slider in fullscreen** (Windows and tablets): video fullscreen has mute, a slider and a percentage readout in the bottom bar, and audio fullscreen has the same control at the bottom. Phones keep using the hardware volume keys.

### Changed
- **Arabic name first: حمزة.** The Android launcher label, the Windows window title, the Start menu entry and shortcuts (the installer renames them), the Apps & features entry, file type names, the tab title, snapshot folder and release title use حمزة. The old spelling is gone from the app and docs. Installer, file names and package ids stay ASCII ("Hamza") so updates keep installing over the same copy.
- Phone fullscreen: the top tool bar is one row and the bottom bar fits (Exit Full no longer cut off). Phone mini player: even 44px buttons, a progress line, and the small mini window fits narrow widths.

## [1.14.0] - 2026-12-04

### Added
- **Playback engines.** Files the WebView cannot play (AVI, FLV, AC3/DTS, AMR, MPEG-TS/PS...) or plays silently (AC3/DTS audio inside MKV/MP4) can now be handed to a native **Media3/ExoPlayer** player on Android, with FFmpeg software audio decoders and hardware MediaCodec video. The HTML element stays the default, so the equalizer, volume boost and visualizers keep working for everything it can decode.
- `js/core/format-support.js` (engine tables, selection, silent-audio detection, codec names), `js/core/media-engine.js` (per-track engine choice with a single fallback attempt), `js/core/native-media-shim.js` (the existing media element becomes a view of the native player, so no UI code changes) and a typed `bridge.native` API.
- Native player (Kotlin, `AazNativePlayer`): direct `content://` playback, speed/volume/loop, A-B loop, embedded audio and subtitle track selection, audio focus and headphone-unplug handling, video on a surface behind the WebView (letterbox, zoom and pan follow the picture) and precise errors that name the codec or container.
- **Build switch:** the native player is compiled when `AAZ_MEDIA3=1`. The Android release workflow now sets it (checked on CI: Media3 1.8.0 + FFmpeg decoder `org.jellyfin.media3:media3-ffmpeg-decoder:1.8.0+1`, arm64). The manual *Android Media3 build* job still reports the APK size. The HTML element stays first, so if the native side is missing or fails to start the app plays exactly as before.
- **Fixed (Android mp3):** an mp3 the WebView refuses ("format not supported") is now handed to the native player, which reads files the WebView's demuxer rejects.
- **Fixed (phone fullscreen):** the top tool bar stays on one row inside the screen and the bottom bar (play, time, title, lock, snapshot, Exit Full) fits without cutting off Exit Full. **Fixed (phone mini player):** the Now Playing strip has even 44px buttons and a progress line, and the small mini window fits narrow widths.
- **Fixed (Visual Style menu):** labels such as "Symmetric Spectrum" wrap inside their boxes instead of being cut off; the picker button truncates with an ellipsis; the menu scrolls inside the stage.
- **Changed (Settings):** sections with headings (Playback, Appearance & subtitles, Sound & privacy, App & updates, Backup), centred title, aligned label/control rows, themed dropdowns and full-width centred buttons.
- `docs/MEDIA-ENGINES.md`: design, enabling, size/licence notes (Media3 Apache-2.0, FFmpeg LGPL), Windows evaluation and the acceptance checklist.

### Not included (documented)
- WMA, WMV/ASF, APE, WavPack and TTA still do not play on Android: Media3 has no demuxer for them (the FFmpeg extension only adds decoders).
- Windows keeps WebView2 playback; the chosen fallback design (bundled FFmpeg/libmpv sidecar for files WebView2 cannot decode) is described but not implemented.

## [1.13.1] - 2026-12-03

### Changed
- Far fewer toasts: routine confirmations (theme, volume, speed, zoom, aspect, shuffle, etc.) are gone. Only errors, undo prompts and things you need to know remain, and they disappear quickly.
- Volume slider is back in the player bar on Android too; on desktop the mouse wheel over the player changes volume.

### Fixed
- Theme picker: long names stay inside their box.
- Android layout sizes to the real screen area instead of 100vw/100vh.

---

## [1.13.0] - 2026-12-03

### Fixed (Android)
- The app now fits the screen: content stays below the status bar and front camera and above the system navigation buttons (and above the keyboard), and uses the whole screen again in fullscreen video.
- Device library: Android now always browses folder by folder. The library opens on a list of folders (with item counts), tapping a folder shows only its files, and Back goes up one level. The old crowded row of folder chips is gone on Android.
- Videos follow their own shape: landscape videos turn the screen to landscape, portrait videos stay portrait, and the phone can still flip 180 degrees. The rotation lock still wins.
- Background playback: audio and video keep playing when the app goes to the background or the screen turns off.
- Playback: the media server now detects the real file type from its first bytes (so a wrong or missing extension does not break playback), and if streaming a local file fails the app retries once from memory before showing an error. More audio and video extensions are recognised (amr, mid, ac3, ape, wv, mpg, flv, wmv, vob and more).

### Changed
- Dropdowns (default speed, aspect ratio, subtitle language, audio device and others) open Hamza's own themed sheet instead of the Android/Windows system picker. Back closes it.

## [1.12.0] - 2026-12-01

### Changed (Android — touch-first)
- The Android app now follows native touch rules instead of web/desktop behaviour: the page can never be zoomed (only the video picture can be pinched/panned, with a zoom chip), no text selection / callouts / image drags, no pull-to-refresh or overscroll dragging, and no desktop-style context menus.
- Long-pressing a queue row or saved playlist opens a **bottom sheet** with large 52px actions; the finger that opened it can no longer dismiss it or trigger an item when lifted.
- Touch targets raised to 44–48dp (top bar, icon buttons, selects, chips, settings rows); settings checkboxes became real switches with a 46px hit area.
- `:hover` styles now apply only to real pointers (`@media (hover: hover)`), so nothing stays "stuck" highlighted after a tap.
- Touch-first copy: the empty state no longer mentions drag & drop; keyboard hints are hidden on sheets.
- Native WebView lock-down (`MainActivity.kt`): no zoom controls, no native long-press toolbar, no popup windows, fixed text scale, no scrollbars/overscroll.

### Added
- `docs/ANDROID-RULES.md` (the rules and where each is enforced) and `docs/PLATFORMS.md` (why one repo with platform layers, and the phased plan for separate desktop/Android builds).
- Tests for the Android helpers, hover guard, touch-target rules and native lock-down.

## [1.11.0] - 2026-11-27

### Added
- **Split view**: show two players side by side (stacked automatically on phones and narrow windows). Start it from the new split button in the tab strip (open a file beside this tab, split with a new empty tab, or show any other open tab beside the current one), from **Media → Split View / Open Two Files Side by Side…**, or with `Ctrl+\`. Each side is a full player with its own controls and queue; the focused side owns the keyboard shortcuts, taskbar/media keys and window title (`Ctrl+Alt+←/→` switches side). Draggable divider (double-click or `Home` resets to 50%, arrow keys nudge), swap sides, switch layout, close split, and an optional "only the active side plays sound" mode. Layout and sound mode are remembered and included in settings backups.
- **8 visualizer styles** with a saved picker: Symmetric Spectrum, Silk Wave, Audio Halo, Stereo Bars (real left/right channels), Studio LED, Heat Map (scrolling spectrogram), Beat Ripples and Off. Colour presets (Theme, Aurora, Sunset, Ocean, Mono), sensitivity, and a "show logo" switch. Style and options persist and are part of settings backups; press `V` to cycle styles.
- Audio Halo and Beat Ripples show the Hamza logo in the centre and pulse with the beat.

### Changed
- New logo (`hamza-final.svg`) in the header, favicon, Windows icons (PNG/ICO) and the Android adaptive icon.
- Visualizers now draw on a full-bleed background layer behind the track title instead of inside a boxed square, are centred/symmetric, DPR-aware and follow the active theme and skin colours.
- Old saved styles migrate automatically (`wave` → Silk Wave, `orb` → Audio Halo).

### Fixed
- Visualizer colours were hard-coded green and ignored the 16 skins and light mode.
- Visualizer scaling/centering went stale after resizing the window or toggling the sidebar; idle (paused) frames are now re-rendered on every resize.
- Short audio stages (phones, split panes) no longer let the track text overlap the visualizer.

## [1.10.1] - 2026-11-26

### Fixed
- The Hamza logo was missing from the packaged app header because the brand folder was not copied into the app bundle. It now ships with the app.
- Remaining "AAZ" text in the app (visualizer centre label, theme preview card, new-window and file-dialog titles) now reads همزة.
- README screenshots refreshed with the Hamza interface.

### Notes
- The repository is now `ahmedzoraa0/hamza`. Windows builds up to 1.10.0 look for updates under their old repository name and will refuse the automatic update; install 1.10.1 manually once.

## [1.10.0] - 2026-11-26

### Changed
- Rebrand: the app is now **Hamza / همزة** (replaces AZ0). New icon and wordmark (`public/brand/hamza-icon.svg`), updated window title, UI text, Android launcher label and adaptive icon, Windows file-association names and release asset names (`Hamza-Setup-*`, `Hamza-Portable-*`, `Hamza-Android-arm64-*`). Internal identifiers (`aaz_*` storage keys, `com.aaz.player`, `backupFormat`) are intentionally unchanged so existing data, backups and updates keep working.
- Status messages are now floating toasts that auto-dismiss (pause on hover/focus, visible in fullscreen) instead of a persistent banner that took space above the video.
- Theme contrast pass: readable muted/secondary text in all skins and a new `--accent-text` token so accent-coloured text stays legible on light themes.

## [1.9.1] - 2026-11-24

### Fixed
- Android launcher icon on legacy devices (API 24-25): generated icon bitmaps now run after `android init` in the release workflow, so the AZ0 mark replaces the Tauri default icon everywhere. Adaptive icon (API 26+) was already correct in 1.9.0.

## [1.9.0] - 2026-11-24

### AZ0 Rebrand
- **New Name and Mark**: The player is now **AZ0** (previously AAZ Player) across the Windows and Android interfaces, the window title, and the installer/portable/APK asset names (`AZ0-Setup`, `AZ0-Portable`, `AZ0-Android-arm64`). A new shaped transparent logo (play intertwined with the lettering) replaces the boxed mark in the app, the README, and all generated taskbar and launcher icons on both platforms.
- **Updater Continuity Preserved**: The app identifier (`com.aaz.player`), update signature prefix (`aaz-player|`), storage keys (`aaz_*`), and the Minisign public key are unchanged, so existing installs keep their settings and continue to receive signed updates; both updater asset-selection predicates accept the new asset names (covered by automated tests).
- **Arabic Startup Fix**: A fresh launch with Arabic saved as the interface language now applies the Arabic strings immediately; previously the Scan Device, Library and Player surfaces opened in English until the language was toggled (regression test added).
- **Presentation**: README refreshed with a natural core-strengths intro, an 8-theme readable montage of real theme UI, and a fully-Arabic Android mockup of the current UI.

---

## [1.8.0] - 2026-11-24

### Android App (New Platform)
- **Native Android Player**: Full Android build via Tauri 2 (`desktop/android-native/`, Kotlin): loopback content server for SAF media, foreground playback service with MediaStyle notification, audio-focus and becoming-noisy handling, sensor orientation lock, auto-PiP, system-bar theming across all 16 skins, LAN/DLNA casting, and a fail-closed signed APK self-updater.
- **Mobile Touch-First Layout**: Dedicated phone UI with touch-slop gesture handling, double-tap seek, edge brightness/volume swipes, pinch zoom, screen lock, structured Back stack, and a bottom navigation bar (Player / Queue / Library / Saved).

### Playback Fixes & Improvements
- **Hold-to-Speed Pins at Exactly 2.0x**: Long-press (touch), mouse hold, and Space hold now pin playback at exactly 2.0x whatever the base rate was (1.0x, 1.5x, 3.0x, or even 100x turbo all go to 2.0x) instead of multiplying the base rate by two; releasing restores the exact previous speed. Holds can never get stuck on: touchcancel/pointercancel, window blur, app backgrounding, a second finger landing, swipe/slop movement, pause, track end, and track change all cancel the hold and restore the base rate, and changing speed from the menu mid-hold updates the restore target coherently.
- **Volume up to 200%, Default 100%**: The volume slider now reaches 200% with real amplification through a Web Audio gain stage (`HTMLMediaElement.volume` is capped at 100% by the platform), using a conservative soft-limited curve whose peak ceiling is verified in automated tests with synthesized audio; the readout clearly marks levels above 100%. Above 100% the sound can distort depending on the source material and can be uncomfortably loud on headphones — this is not hearing protection. Fresh installs default to 100%; previously saved volumes are preserved on upgrade. If the gain path is unavailable on a platform, volume clamps visibly at 100% instead of pretending.

### Android Media Library: File-Manager Browsing
- **Hierarchical Folder Browsing**: The Android library now behaves like a file manager: granted folders appear as roots, tapping a folder shows its immediate children (subfolders first, then that folder's media files only), with a breadcrumb path bar and one-level-at-a-time SAF listing via `DocumentsContract.buildChildDocumentsUriUsingTree` so large folders open fast. Android Back climbs one folder level before leaving the library. Granted folders keep their persisted URI permissions across restarts. Desktop keeps its existing library UX.

### Mobile UX
- **Logo-Only Top Bar on Mobile**: On phone-width layouts (and Android generally) the header shows the AAZ logo only — the "AAZ Player" wordmark no longer crowds the mobile top bar; the full wordmark remains on desktop.

### Housekeeping
- Removed three unreferenced bundled text artifacts from `public/assets/aistudio/` that were shipping inside the Windows installer and Android APK.

---

## [1.7.0] - 2026-11-22

### Native Windows Taskbar & Media Session
- **Windows Taskbar Thumbnail Media Controls**: Added native `ITaskbarList3` thumbnail toolbar (`Previous`, `Play/Pause`, `Next`) with programmatic 24×24 BGRA icons, `TaskbarButtonCreated` Explorer-restart recovery, live enabled/disabled and localized tooltip sync, and clean GDI resource disposal on window destroy.
- **OS Media Keys (`navigator.mediaSession`)**: Wired metadata, playback state, and play/pause/previous/next/seek action handlers for keyboard media keys and Windows media flyouts.

### Mini Player Overhaul
- **Crisp SVG Controls & Seek Bar**: Replaced emoji icons in the Mini Player HUD with crisp inline SVGs, added a live scrubbable seek bar with elapsed/remaining time display, `S` (360×202) / `M` (480×270) / `L` (640×360) quick size presets, and Minimize / Close buttons.
- **Audio Compact Mode & Frameless Resize Polish**: Added always-visible HUD mode when playing audio or paused, 5px edge clearance so Windows frameless resize handles remain effortless to grab, drag-threshold + double-click to return to full player, and DPI/work-area-safe geometry clamping with single-step maximized restore.
- **Accessibility**: Added `@media (prefers-reduced-transparency: reduce)` fallback for Glass skin and Mini Player HUD, and included Mini Player transitions in `prefers-reduced-motion`.

### Updater Security & Reliability Hardening
- **Replay & Downgrade Protection**: Bound Minisign trusted comments to exact release version, filename, and SHA-256 (`aaz-player|version=<ver>|file=<name>|sha256=<hash>`) and verified them in Rust before accepting an installer.
- **Private Update Staging & Concurrency Guard**: Moved downloaded installers into app-private `app_cache_dir/updates` with unique nonces, automatic cleanup of old installers, an RAII concurrency lock preventing overlapping downloads, and explicit `aaz:update-status` error reporting on installer launch failure.
- **Fail-Closed Release Workflow**: Updated `.github/workflows/release.yml` to block stable releases when `AAZ_UPDATER_SIGNING_KEY` or `AAZ_UPDATER_PUBLIC_KEY` is missing (with an explicit opt-in `allow_unsigned_preview` prerelease flag on manual `workflow_dispatch`) and to pull release notes directly from `CHANGELOG.md`.

### Bug Fixes & Stability
- **Keyboard Shortcuts**: Fixed overridden shortcuts reverting to their default key via an explicit unbound sentinel, allowed shortcuts while range/button/checkbox/radio inputs are focused, unified menu hints (`Previous Track: Shift+P`, `Next Track: N`, `PiP: P`, `Cast: C`), and unified subtitle timing steps to `±0.25s`.
- **Session Resume & Watch History**: Fixed `Clear Saved Session` leaving stale desktop paths (`trackFullPath` / `nativeTrackPaths`), eliminated double-loading and wrong-track seeking in `openExternalPathAtTime`, fixed the Watch History remove tooltip and added an indicator when more than 20 entries exist.
- **Cross-Window & Backend Hardening**: Synced theme, skin, and language changes across independent windows via `storage` events, memoized WebGL GPU detection with explicit context disposal, bounded Rust directory scans (`MAX_DIR_SCAN_DEPTH = 24`, `MAX_DIR_SCAN_ENTRIES = 25,000`) and text file reads, enforced authorization in `aaz_find_nearby_subtitle`, added fallback window recovery in single-instance handling, and fixed Vite ESM `__dirname` usage.

---

## [1.6.0] - 2026-11-21

### Theme Studio & UI Consolidation
- **16-Theme Green-Identity Studio (32 Dark & Light Modes)**: Added 16 distinct visual themes preserving AAZ Player's green identity—including Minecraft, LEGO, Roblox, Super Arcade 16-Bit, Classic OS 95, Game Boy LCD, Blueprint CAD, Glassmorphism, Comic Pop, Terminal CRT, Paper Editorial, and more—accessible via `View -> Theme Style`.
- **Unified Sidebar & Open Recent History**: Moved Watch History into `Media -> Open Recent` submenu, unified the Library tab layout with Queue and Saved Playlists, and added automatic desktop session resume without re-prompting Windows Explorer.
- **Offline Fonts & Hardened Packaging**: Bundled Cairo, JetBrains Mono, and Plus Jakarta Sans WOFF2 fonts locally (zero external font requests), removed `.ts` from Windows file associations, added bilingual `NO_LAN_IP` and audio output fallback notices, and replaced silent catch blocks with structured error logging.

---

## [1.5.0] - 2026-11-21

### Security Hardening (Phase 1)
- **Custom Media Protocol (`aazmedia://`)**: Added canonical path resolution, user-authorized media path allowlisting, extension & regular-file enforcement, and strict HTTP Range parsing.
- **Local Cast & DLNA/UPnP Server**: Bound Cast HTTP streaming to the detected private LAN IP (fallback `127.0.0.1`), added 256-bit per-session token authentication with constant-time comparison, restricted DLNA SOAP/XML requests to discovered RFC 1918 LAN devices with bounded 256 KB reads, and ensured clean server shutdown on exit.
- **Content Security Policy**: Replaced `"csp": null` in `tauri.conf.json` with a restrictive CSP enforcing `script-src 'self'` (no inline scripts).
- **Verified Auto-Updater**: Enforced strict GitHub HTTPS host/path allowlists (including redirect verification), 150 MB download cap, atomic `.part` download, PE `MZ` header validation, and SHA-256 checksum verification (`SHA256SUMS.txt` / GitHub asset digest) prior to installer execution.
- **Hardened Cross-Window Messaging**: Replaced wildcard `postMessage(..., '*')` with strict same-origin, source-window, `tabId`, message-type, and payload schema verification.

### Architecture & Stability (Phase 2)
- **Modular Frontend**: Extracted the monolithic inline script and stylesheet from `index.html` into `css/styles.css` and acyclic ES modules under `js/core/`, `js/utils/`, `js/modules/`, `js/ui/`, and `js/app/`.
- **Versioned Storage (`v4`)**: Added non-destructive `v1`/`v2`/`v3` -> `v4` migration with automatic pre-migration backup (`aaz_media_player_backup_v3`), schema validation, and JSON Backup/Restore.
- **Error Handling & Performance**: Added centralized bilingual user-facing error handling (`js/utils/error-handler.js`), debounced search filtering, and `DocumentFragment` rendering.
- **CI & Automated Testing**: Added `.github/workflows/ci.yml`, updated `.github/workflows/release.yml` to publish `SHA256SUMS.txt`, added `tests/run-tests.cjs` and Rust unit tests, removed unused template remnants, and updated `desktop/README.md` for Rust + Tauri v2.

### New Features (Phase 3)
- **Mini Player Mode**: Compact floating player HUD reusing the active playback engine with always-on-top pinning, Play/Pause, Prev/Next, Volume/Mute, drag-to-move, and Return to Full Player.
- **Window Layout Persistence**: Remembers main and mini-player window bounds and maximized state with multi-monitor safety clamping.
- **Watch History**: Dedicated History sidebar tab tracking recently played items, resume timestamps, auto/manual completion, search, individual removal, clear all, and pause-recording privacy toggle.
- **Media Library**: Dedicated Library sidebar tab for user-selected folders only with rescan, folder removal, search, audio/video filtering, and Name/Date/Duration sorting.
- **Advanced Saved Playlists**: Added live Saved Playlists search and Duplicate Saved Playlist action.
- **Customizable Keyboard Shortcuts**: Upgraded Shortcuts modal into an interactive editor with live key capture, conflict detection/override, and per-action / global reset.
- **Playback Settings & UX Polish**: Added Playback Settings modal (default speed, default volume, resume toggle, subtitle language preference, default aspect ratio, audio output preference, watch history toggle, live WebGL/GPU status, JSON backup/restore) plus stage buffering indicator.

---

## [1.4.2] - 2026-06-03

### Fixed & Improved
- **System Default Audio Output (Windows WebView2)**: Automatically resolves Windows' concrete hardware output device ID backing `System Default Output` (matching `groupId`/label) instead of leaving WebView2 on a silent virtual `""` sink, re-binds live on `devicechange`, and persists the user's chosen audio output device across restarts.
- **Saved Playlists Mix-Up Fix**: Fixed stale `nativeFolderPath` leaking across sessions/drops/imports/tabs and prioritized exact saved file paths (`nativeFilePaths` / `trackMeta.fullPath`) when opening Saved Playlists — also auto-healing previously affected saved playlists and preventing multi-tab `localStorage` overwrites.
- **Saved Playlists Full Management**: Added visible Delete icon button on every card (with 1-click Undo), Pointer-Events drag-and-drop reordering, and a right-click context menu (Open, Inline Rename, Move Top/Up/Down/Bottom, Export `.XSPF`/`.M3U8`/`.PLS`, Delete).
- **Native Tauri v2 Drag & Drop**: Wired `tauri://drag-drop` so files and folders dragged from Windows Explorer always carry real disk paths.

---

## [1.4.1] - 2026-06-02

### Fixed & Improved
- **Playlist Drag-and-Drop Reordering**: Replaced native HTML5 drag with a smooth Pointer-Events reorder engine with live drop indicator, floating ghost preview, and edge auto-scroll (fixes WebView2 blocked drag cursor).
- **Resizable Playlist Sidebar**: Added a draggable vertical split-pane handle between the player stage and playlist sidebar (LTR & RTL support, double-click to reset, persisted width).
- **Default Audio Output Auto-Play**: Fixed silent initial playback in WebView2 by keeping native audio output active until DSP/Visualizer is needed and binding the default WASAPI sink cleanly.
- **Top Bar Double-Click Maximize**: Removed conflicting native drag-region double-toggle and added a drag movement threshold + cooldown so double-clicking the top bar cleanly maximizes/restores.
- **Cast Button Placement**: Kept the Cast button exclusively in the top video toolbar (removed duplicate bottom dock button).
- **Concise README**: Streamlined repository README into clean scannable Arabic & English headlines.

---

## [1.4.0] - 2026-06-01

### Added — Playlist Powerhouse
- **Manual Drag-and-Drop Reordering**: Reorder tracks freely via drag handle with live insertion indicators; manual order persists across sessions and Saved Playlists.
- **Playlist Track Right-Click Context Menu**: Play Now, Play Next (`Up Next` priority queue with `#1`/`#2` badges), Stop After This Track, Move to Top / Up (`Alt+↑`) / Down (`Alt+↓`) / Bottom, Star/Unstar, Mark Watched/Unwatched, Reset Resume Position, Copy Filename, and Remove (`Delete`) with 1-click Undo.
- **Per-Track Resume Progress & Watched Tracking**: Mini resume progress bar on partially watched items, automatic ✓ watched detection at ≥92%, and total duration + watched count in the playlist header.
- **Playlist Power Tools Menu**: Append Files/Folder without clearing the queue, Shuffle Queue Order, Remove Duplicates, Remove Watched Items, Clear Up Next Queue, plus new `Manual` and `Length` sort modes.

### Added — Cast to TV & Smart Screens
- **Native Rust DLNA / UPnP Smart TV Discovery & Casting**: Discovers Samsung, LG, Sony, Android TV, Xbox, and DLNA renderers over local Wi-Fi and casts local media with Play/Pause/Stop remote controls.
- **Built-In Wi-Fi LAN HTTP Range Streaming Server**: Streams local media (HTTP 206) and timing-synced `.VTT` subtitles to any Smart TV browser or phone on the same Wi-Fi.
- **Windows Wireless Display (`Miracast`)** launcher and **Browser Remote Playback** support (`C` shortcut + Cast buttons in dock and video toolbar).

### Added — GitHub Documentation
- Bilingual `README.md` (Arabic RTL first, English below), `LICENSE` (MIT), and `CHANGELOG.md`.

---

## [1.3.1] - 2026-05-15

### Improved
- Replaced default OS scrollbars across menus and panels with sleek theme-matched scrollbars.
- Converted flat menu sections (Playback Speed, Sleep Timer, EQ Presets, Aspect Ratio, Zoom, Crop) into cascading flyout submenus with smart viewport flip and RTL support.
- Replaced native browser right-click menu with a full themed AAZ Player stage context menu.
- Switched to a frameless Windows Tauri v2 window with integrated tab-strip drag area and native Minimize / Maximize / Close controls.

---

## [1.3.0] - 2026-05-01

### Changed
- Migrated desktop shell from Electron to ultra-lightweight **Rust + Tauri v2** (~4–6 MB installer, instant startup, native `aazmedia://` HTTP Range protocol, native system font discovery, native fuzzy subtitle scanner, and native GitHub Releases updater).
- Added VLC-grade Video Controls (Aspect Ratio, Zoom, Crop, frame-by-frame stepping, and high-res PNG Snapshots).
- Fixed menu checkmark alignment for both LTR (English) and RTL (Arabic).

---

## [1.2.0] - 2026-04-15

### Added
- Multi-tab workspace with independent per-tab and per-window audio output channel selection (`setSinkId`).
- Smart auto-detection of nearby & fuzzy-matched `.SRT` / `.VTT` subtitles with automatic UTF-8 / Windows-1256 decoding.
- Subtitle Style & System Font Studio with pinned live preview and instant subtitle timing sync (`G` / `H`).
- Reliable double-click & button fullscreen toggle with Audio View ↔ Video View switching while in fullscreen.

---

## [1.0.0] - 2026-03-20

### Added
- Initial release of AAZ Player with local folder/file playback, 5-Band Equalizer, 4 visualizers, Saved Playlists Library, `.XSPF`/`.M3U8`/`.PLS` import & export, A–B loop, timestamp bookmarks, sleep timer, and bilingual Arabic/English Dark & Light UI.
