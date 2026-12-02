# Hamza on Android — touch-first rules / قواعد الأندرويد

**ملخص بالعربي:** تطبيق الأندرويد لازم يتصرف كتطبيق موبايل أصلي مش كصفحة ويب ولا كبرنامج ديسكتوب.
اللمس هو الأساس: مفيش قوائم زي الماوس، مفيش تكبير للصفحة (التكبير للفيديو بس)، مفيش تحديد نص أو سحب صور،
وكل زر هدفه 44–48dp على الأقل. القواعد دي مقفولة في الكود وبتتفحص في الاختبارات.

Hamza on Android must behave like a native media app — not like a web page and not like a desktop program.
Everything is designed for a finger, never for a mouse or keyboard.

## The rules and where they are enforced

| # | Rule | Enforced by |
|---|------|-------------|
| 1 | The page itself can never be zoomed (pinch, double-tap, browser zoom). **Only the video picture can be zoomed/panned.** | viewport `user-scalable=no, maximum-scale=1` (`js/core/android-rules.js`), `touch-action: manipulation`, multi-touch blocker that exempts the video stage (`js/modules/video-zoom.js`), WebView `setSupportZoom(false)` (`MainActivity.kt`) |
| 2 | No desktop-style context menu on long-press / right-click. Item actions open as a **bottom sheet** (with a scrim and grab handle). | global `contextmenu` swallow outside text inputs, `attachTouchLongPress` → bottom-sheet CSS, native `setOnLongClickListener { true }` |
| 3 | The finger that opened a sheet must never dismiss it or trigger one of its items when it lifts. | `contextMenuGuardUntil` (held until finger-up, +450 ms) in `player-app.js` |
| 4 | No text selection, callouts or image dragging outside real text inputs. | `user-select: none`, `-webkit-touch-callout: none`, `selectstart`/`dragstart` blockers |
| 5 | No pull-to-refresh, overscroll glow or scrollbars dragging the UI around. | `overscroll-behavior: none`, `OVER_SCROLL_NEVER`, scrollbars disabled |
| 6 | **No sticky hover.** `:hover` styles exist only for real pointers. | every `:hover` rule lives inside `@media (hover: hover)` (checked by a test) |
| 7 | Touch targets are at least 44 dp (icon buttons 48 dp); switches have a 46 px hit area. | `html.is-android-rules` / `html.is-android` rules; audited with a script (0 small targets on main, settings, themes, EQ, picker) |
| 8 | No wording about mouse, keyboard, drag & drop or shortcuts. | `emptyDescMobile`, `stageEmptyTitleMobile`, `.menu-shortcut` hidden |
| 9 | System UI is respected: cut-outs (`viewport-fit=cover` + `env(safe-area-inset-*)`), back button closes sheets/modals before exiting, fixed text scale (`textZoom = 100`) so the layout never breaks. | CSS + `MainActivity.kt` |
| 10 | Fullscreen is for the video only; the app chrome is never "enlarged like a web page". | stage fullscreen + `video-zoom.js` |

## How to test

* Unit tests: `npm test` (helpers, hover guard, 44/48 px rules, native WebView lockdown).
* Manual (device): long-press a queue row → sheet stays open after lifting your finger; pinch the UI → nothing zooms; pinch the video → it zooms (chip shows the level); tap a settings switch from the side of the row → it toggles.
* Not covered by CI: anything that needs a real Android WebView (Kotlin settings are only checked textually).
