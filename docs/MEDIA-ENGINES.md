# Playback engines — what plays, how, and what is still missing

**ملخص بالعربي:** Hamza دلوقتي عنده محركين: عنصر الميديا العادي في الـ WebView (الأساسي، وبيحافظ على المعادل والفيجوالايزر)،
ومشغّل أصلي على الأندرويد (Media3/ExoPlayer + مفككات FFmpeg الصوتية) بيتفعّل **تلقائيًا بس** لما الـ WebView ما يقدرش يشغّل الملف
(مثلاً AVI/FLV/AC3/DTS/AMR/MPEG-TS) أو يشغّل الفيديو من غير صوت. المشغّل الأصلي **مش مفعّل في البناء العادي**؛ بيتفعّل ببناء
تجريبي بمتغير `AAZ_MEDIA3=1` (فيه job يدوي في CI). صيغ WMA/WMV/APE/WavPack لسه مش مدعومة على أي محرك (التفاصيل تحت).

## Design: element first, native on demand

```
file selected ──► format-support.js ──► element (default)  ──error / silent audio──► native Media3 (Android, enabled in the release workflow)
                                    └─► native (container the WebView can't open: AVI, FLV, AC3, DTS, AMR, MPEG-TS, ...)
```

* `js/core/format-support.js` — tables (what the WebView / Media3 can demux), `chooseEngine()`, silent-audio detector, codec names for error messages.
* `js/core/media-engine.js` — orchestrator (per-track choice, one fallback attempt per track, never loops back to a failed engine).
* `js/core/native-media-shim.js` — while native plays, the existing `<video id="mediaEngine">` element is *shadowed*: reads come from native state,
  writes go to the native player, native events are re-dispatched as DOM events. The ~180 existing `el.media` uses (queue, resume, speed, subtitles,
  media session, sleep timer...) therefore work unchanged; `uninstall()` restores a normal element.
* `js/core/desktop-bridge.js` → `bridge.native` — typed API (`load/play/pause/seek/setRate/setVolume/setMuted/setLoop/setRect/setVideoVisible/
  listTracks/setAudioTrack/setSubtitleTrack/setAbLoop/release/onEvent`) over `AAZAndroid.nativeCall(method, json)` and the `native-player` event channel.
* Kotlin: `AazNativeEngine.kt` (interface + reflective loader, always built) and `media3/AazNativePlayer.kt` (ExoPlayer implementation, built only with
  `AAZ_MEDIA3=1`). Without the opt-in the loader returns `null`, `bridge.native.available()` is `false`, and nothing changes.

### Why not "native for everything"?
The equalizer, volume boost, visualizers and the audio graph all hang off a WebAudio node attached to the HTML element. A native-first design would silently
disable them for every file until native equivalents (`android.media.audiofx.Equalizer/LoudnessEnhancer`, an `AudioProcessor` FFT feed) exist.
Element-first keeps those features for everything the WebView can decode, and the native player takes over only where the alternative is "not supported".
Flipping the default later is a one-line preference (`localStorage aaz_engine_pref = native`) — the shim/orchestrator already support it.

## Android: enabling the native player

1. Build with `AAZ_MEDIA3=1` (GitHub: Actions → *CI* → *Run workflow* runs the **Android Media3 build** job and prints the APK size; for releases set the env var in `release.yml`).
2. `configure-android.cjs` then adds `AazNativePlayer.kt`, the Media3 dependencies (`AAZ_MEDIA3_VERSION`, default 1.8.0), the FFmpeg decoder
   (`AAZ_MEDIA3_FFMPEG`, default `org.jellyfin.media3:media3-ffmpeg-decoder:<version>+1`, or `none`), keep rules and `abiFilters arm64-v8a`.
3. **Verify the FFmpeg coordinate**: Google does not publish a prebuilt `media3-decoder-ffmpeg`. The default points at Jellyfin's prebuilt artifact; check that
   the version exists for your Media3 version, or build the extension yourself (NDK + FFmpeg sources) and publish it to a repository, then set `AAZ_MEDIA3_FFMPEG`.

### Size and licences
* Expected APK growth (estimate — measure with the CI job): Media3 core ≈ 1–2 MB after R8; FFmpeg decoders (arm64 only) ≈ 4–9 MB depending on the build.
* Media3: Apache-2.0. FFmpeg: LGPL-2.1+ (the extension is shipped as a shared library; keep the FFmpeg/extension licence texts and source offer with the app, and do not use `--enable-gpl` / `--enable-nonfree` builds).

### What the native player handles
* Containers (Media3 extractors): MP4/M4A/MOV, MKV/WebM, MP3, OGG, WAV, FLAC, AAC, AC3/E-AC3, AMR, FLV, MPEG-PS/TS, MIDI. AVI and raw DTS depend on the Media3 version — verify on a device.
* Audio codecs: platform MediaCodec decoders first; FFmpeg software decoders fill the gaps (AC3/E-AC3/DTS/TrueHD/ALAC/Vorbis/Opus/FLAC...). Video: hardware MediaCodec only; a missing decoder produces
  "this device has no decoder for H.265 (HEVC)" (codec named).
* Tracks: embedded audio/subtitle listing and selection, A-B loop, speed 0.25–4×, volume/mute, repeat-one. Sidecar `.srt/.vtt` are rendered by the existing web subtitle engine against the native clock.
* Background/lock-screen: the native player keeps playing with the screen off; the existing `AazPlaybackService`/MediaSession is driven by the same events the page already forwards.
  Audio focus and "becoming noisy" (headphone unplug) are handled by ExoPlayer.
* Video surface: a `SurfaceView` placed *behind* the WebView; the web layer reports the final picture rectangle (letterbox/zoom/pan included, clipped to the frame) and makes the frame's ancestors transparent.
  Fullscreen on Android uses the CSS pseudo-fullscreen for native video (the DOM Fullscreen API would lift the stage above the surface).

### Known limitations in native mode (all documented, none silent)
* No equalizer / volume boost above 100% / visualizer data while a file plays natively (the element is silent). Planned: `Equalizer`, `LoudnessEnhancer`, FFT `AudioProcessor`.
* **Still unsupported on Android: WMA, WMV/ASF, APE (Monkey's Audio), WavPack, TTA.** The Media3 FFmpeg extension only provides *decoders*; there is no ASF/APE/WV *demuxer* in Media3.
  Playing these needs an FFmpeg/mpv based engine (e.g. libmpv for Android) as a third engine — the engine table already marks them "unsupported everywhere" instead of failing silently.
* Not verified in this repository's CI: everything in the checklist below that needs a real phone.

## Windows desktop — evaluation and decision

| | (a) Keep WebView2, add a fallback only for files it cannot decode | (b) libmpv for everything, web UI on top |
|---|---|---|
| Installer size | + ffmpeg/libmpv (≈ 30–80 MB depending on build) only if bundled | same DLL, plus UI plumbing |
| Signing | every shipped DLL/EXE must be signed with the release certificate (fail-closed workflow) | same |
| Control latency / seeking | transcode/remux sidecar: seeking = restart from offset; libmpv child window: native seek | native |
| Subtitles | web renderer (unchanged) for the element; libass for libmpv | libass (UI must be rebuilt for styling) |
| GPU / HDR | WebView2 path unchanged | libmpv gives HDR tone-mapping but the web UI sits over a child HWND (airspace/transparency problems with WebView2) |
| Regression risk | low: existing path untouched | high: all controls, visualizer, EQ, fullscreen, mini-player, split view change |

**Decision: (a).** The orchestrator, format tables, error detection (element error + silent-audio watchdog) and the engine abstraction are engine-agnostic and are already in place; Windows needs a *third engine*
behind the same `native` bridge contract (a Rust sidecar: bundled `ffmpeg.exe` remuxing/transcoding to a fragmented-MP4 stream served on loopback, or libmpv in a child window).

**Not implemented in this change.** It requires compiling and signing Rust + native DLLs and testing on Windows, which was not possible here; shipping unverified Rust would risk the signed release (the workflow runs `rustfmt`/`clippy` fail-closed).
Next step when a Windows build environment is available: add `engine: 'sidecar'` to `format-support.js`, implement `aaz_sidecar_*` commands in `src-tauri/src/`, bundle the DLL/EXE in `release.yml` before signing.

## Acceptance checklist (run on a real phone / Windows PC)

* Seek + play: mp3 (± ID3), m4a/aac, flac, wav, ogg/opus, amr, ac3, dts; mp4/h264, mkv with AC3 or DTS audio, avi, flv, mpg/ts, 3gp, webm/vp9. Expected "unsupported" today: wma, wmv, ape, wv.
* Background: video → Home → audio continues; lock screen controls; notification play/pause/next; return → video resumes in sync.
* Orientation: landscape video opens landscape, portrait stays portrait, rotation lock respected, PiP works (surface follows the frame).
* Embedded audio/subtitle switching; sidecar srt/vtt; resume position, speed, volume, queue/next/previous, repeat/shuffle, sleep timer.
* APK installs over the previous version (same key); compare size with the CI job; cold start within 15%.
