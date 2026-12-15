<div align="center">
  <img src="desktop/assets/icon.png" alt="همزة" width="96" height="96" />
  <h1>همزة</h1>
  <p><strong>مشغّل صوت وفيديو محلي على ويندوز — مكتبتك على جهازك، دون إنترنت</strong><br/>
  A local audio &amp; video player for Windows</p>
  <p>
    <img src="https://img.shields.io/badge/v2.0.0-3dc479?style=for-the-badge" alt="v2.0.0" />
    <img src="https://img.shields.io/badge/Windows-0f2d1d?style=for-the-badge&logo=windows" alt="Windows" />
    <img src="https://img.shields.io/badge/Rust%20%2B%20Tauri%20v2-1f6f46?style=for-the-badge&logo=rust" alt="Rust + Tauri v2" />
    <img src="https://img.shields.io/badge/MIT-2ea05f?style=for-the-badge" alt="MIT" />
  </p>
  <p>
    <a href="../../releases/latest"><strong>⬇️ تحميل أحدث إصدار</strong></a>
  </p>
</div>

<p align="center">
  <img src="docs/screenshots/hero-egyptian.jpg" alt="همزة أثناء تشغيل ملف صوتي في عالم مصر القديمة" width="100%" />
</p>

همزة مشغّل مكتبي سريع يفتح ملفاتك الصوتية والفيديو من القرص مباشرة: تبويبات، مكتبة، كلمات، ترجمة، ومعادل صوت. كل ذلك يعمل دون اتصال، وملفاتك لا تُرفع إلى أي خادم.

## أهم ما فيه

- **مكتبتك، دون إنترنت** — يفتح الملفات والمجلدات وقوائم التشغيل من جهازك فقط. لا حساب، ولا رفع، ولا تتبّع.
- **تبويبات كالمتصفح** — كل تبويب مشغّل مستقل بصوته وقائمته، والجلسة تعود كما تركتها بعد الإغلاق.
- **كلمات وترجمة** — كلمات متزامنة تُقرأ بالاتجاه الصحيح للعربية، وبحث عن الكلمات داخل التطبيق بعد موافقتك، وترجمة تلقائية.
- **صوت حقيقي** — مستوى من 0 إلى 200%، ومعادل، ومخرج صوت لكل تبويب على حدة.
- **فيديو كامل** — ملء الشاشة، وترجمات معايرة، وتنقّل إطار بإطار، ونافذة مشغّل صغيرة تبقى فوق النوافذ.
- **تحديث آمن** — كل إصدار موقّع بـ Minisign ومعه بصمة SHA-256، وأي تحديث بلا توقيع يُرفض.

## العوالم

افتح «عوالم همزة» من القائمة، فتجد أحد عشر عالمًا، لكل واحد وضع داكن ووضع فاتح: مصر القديمة، الأضواء الإسلامية، الشتاء، الربيع، الصيف، الخريف، ليجو، ماينكرافت، روبلوكس، إداج، وهمزة. كل عالم له رسمه وحركته وألوانه، والتبديل بينها بنقرة.

<p align="center">
  <img src="docs/screenshots/themes-window.jpg" alt="نافذة عوالم همزة وفيها أحد عشر عالمًا" width="100%" />
</p>

<p align="center">
  <img src="docs/screenshots/theme-winter.jpg" width="32%" alt="عالم الشتاء" />
  <img src="docs/screenshots/theme-glass.jpg" width="32%" alt="عالم إداج" />
  <img src="docs/screenshots/theme-islamic.jpg" width="32%" alt="عالم الأضواء الإسلامية" />
</p>

## التثبيت

1. افتح [أحدث إصدار](../../releases/latest) ونزّل مثبّت ويندوز، واسمه يبدأ بـ `Hamza-Studio-Setup-`.
2. شغّله. لا يحتاج إلى صلاحيات مدير، ولا إلى تثبيت أي شيء آخر.
3. يعمل على ويندوز 10 و11 بنسخة 64 بت.

كل ملف منشور هنا موقّع بـ Minisign ومعه `SHA256SUMS.txt`، والتطبيق يرفض أي تحديث لا يجتاز التحقق من البصمة والتوقيع.

## التطوير

يحتاج Git وNode 22.12+ ومتطلبات بناء Tauri على ويندوز. اسحب أثر `Windows-shared-tools` من مسار ويندوز إلى `desktop/codecs` بحيث تكون ملفات EXE وDLL في المجلد نفسه، ثم من داخل `desktop`:

```sh
npm install
npm install --no-save --ignore-scripts @fontsource/ibm-plex-sans-arabic @fontsource/el-messiri @fontsource/alexandria @fontsource/readex-pro @fontsource/noto-naskh-arabic
npm run check:studio
npm run dev
npm run build
```

تُجمَّع نسخة ويندوز في `desktop/target/studio-work/desktop`، والمثبّت تحت `src-tauri/target/release/bundle/nsis`. التفاصيل الكاملة في [دليل تجميع ويندوز](desktop/studio/README.md). الاختبارات: `node tests/run-tests.cjs`.

---

## English

Hamza is a fast desktop player for the audio and video on your own disk: tabs, a media library, lyrics, subtitles and an equalizer, all working offline. Nothing is uploaded anywhere.

- **Your library, offline** — opens files, folders and playlists from your machine. No account, no uploads, no tracking.
- **Browser-style tabs** — each tab is an independent player with its own sound and queue, and the session returns exactly as you left it.
- **Lyrics and translation** — time-synced lyrics with correct right-to-left rendering for Arabic, in-app lyrics search with your consent, and automatic subtitles.
- **Real audio control** — 0–200% volume, an equalizer, and per-tab audio output.
- **Full video** — fullscreen, timed subtitles, frame-accurate stepping, and a small always-on-top player window.
- **Verified updates** — every release is signed with Minisign and carries SHA-256 sums; anything unsigned is refused.

**Themes.** The theme window holds eleven worlds, each with a dark and a light variant: Ancient Egypt, Islamic Lights, Winter, Spring, Summer, Autumn, Lego, Minecraft, Roblox, Edges and Hamza. Each has its own artwork, motion and palette.

<p align="center">
  <img src="docs/screenshots/theme-winter.jpg" width="32%" alt="Winter world" />
  <img src="docs/screenshots/theme-glass.jpg" width="32%" alt="Edges world" />
  <img src="docs/screenshots/theme-islamic.jpg" width="32%" alt="Islamic Lights world" />
</p>

**[Download the latest release](../../releases/latest)** — the Windows installer, named `Hamza-Studio-Setup-` followed by the version. Windows 10/11 64-bit, no admin rights needed.

---

<div align="center">
  <sub>همزة — MIT License</sub>
</div>
