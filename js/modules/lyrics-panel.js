/**
 * Local lyrics and translation panel.
 * Supports plain text and timestamped LRC, per-track local persistence,
 * embedded tags on desktop, and explicit browser search by track metadata.
 */
export function parseLyricsText(input) {
  const text = String(input || '').replace(/^\uFEFF/, '').replace(/\r/g, '').slice(0, 200000);
  const lines = [];
  let offset = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    const offsetMatch = line.match(/^\[offset:([+-]?\d+)\]$/i);
    if (offsetMatch) { offset = Math.max(-60000, Math.min(60000, Number(offsetMatch[1]) || 0)); continue; }
    const tags = [...line.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    const content = line.replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g, '').trim();
    if (!tags.length) {
      if (line && !/^\[(?:ar|ti|al|by|re|ve|length):/i.test(line)) lines.push({ time: null, text: line });
      continue;
    }
    for (const tag of tags) {
      const min = Number(tag[1]), sec = Number(tag[2]), frac = tag[3] || '0';
      if (sec > 59) continue;
      const fraction = frac.length === 1 ? Number(frac) * 100 : frac.length === 2 ? Number(frac) * 10 : Number(frac);
      lines.push({ time: Math.max(0, min * 60000 + sec * 1000 + fraction + offset) / 1000, text: content });
    }
  }
  lines.sort((a, b) => (a.time ?? -1) - (b.time ?? -1));
  // In a timestamped file the untimed leftovers are header noise: they carry no
  // position on the timeline, so highlighting would stick to them at 0s.
  const timed = lines.some((line) => line.time !== null);
  return { timed, lines: timed ? lines.filter((line) => line.time !== null) : lines };
}

export function createLyricsPanel({ document: doc = globalThis.document, window: win = globalThis.window, mediaEl, getTrack, bridge, getLang = () => 'en', notify = () => {} } = {}) {
  if (!doc || !mediaEl) return { destroy() {} };
  const $ = (id) => doc.getElementById(id);
  const panel = $('lyricsPanel'), toggle = $('lyricsToggleBtn'), content = $('lyricsContent');
  if (!panel || !toggle || !content) return { destroy() {} };
  const els = {
    close: $('lyricsCloseBtn'), tabs: [...panel.querySelectorAll('[data-lyrics-tab]')],
    track: $('lyricsTrackLabel'), edit: $('lyricsEditBtn'), load: $('lyricsLoadBtn'),
    search: $('lyricsSearchBtn'), file: $('lyricsFileInput'), editorWrap: $('lyricsEditorWrap'),
    editor: $('lyricsEditor'), save: $('lyricsSaveBtn'), cancel: $('lyricsCancelBtn'),
  };
  const storeKey = 'hamza_lyrics_v1';
  let activeTab = 'lyrics', currentKey = '', data = { lyrics: '', translation: '' }, parsed = { timed: false, lines: [] }, activeIndex = -1;
  const lang = () => getLang() === 'ar' ? 'ar' : 'en';
  const labels = {
    en: { title:'Lyrics', empty:'No lyrics loaded. Add text or open an LRC file.', edit:'Edit / Paste', load:'Open .LRC / .TXT', search:'Search in browser', saved:'Lyrics saved for this track.', missing:'Select an audio track first.', noTrack:'No track is selected.', audioOnly:'Lyrics are available for audio tracks. Switch to an audio track to use this panel.', lyrics:'Lyrics', translation:'Translation', searchQ:'lyrics' },
    ar: { title:'الكلمات', empty:'لا توجد كلمات بعد. أضف النص أو افتح ملف LRC.', edit:'تعديل / لصق', load:'فتح ملف LRC / TXT', search:'بحث في المتصفح', saved:'تم حفظ الكلمات لهذا الملف.', missing:'شغّل ملفًا صوتيًا أولًا.', noTrack:'لا يوجد ملف محدد حاليًا.', audioOnly:'الكلمات متاحة للملفات الصوتية. انتقل إلى ملف صوتي لاستخدام هذه النافذة.', lyrics:'الكلمات', translation:'الترجمة', searchQ:'كلمات' },
  };
  const t = (key) => labels[lang()][key] || labels.en[key];
  const getKey = (track) => String(track?.key || track?.fullPath || track?.path || track?.filePath || track?.name || '');
  const trackLabel = (track) => [track?.title || track?.name || '', track?.artist || ''].filter(Boolean).join(' — ');
  function readStore() {
    try { const all = JSON.parse(win.localStorage.getItem(storeKey) || '{}'); return all && typeof all === 'object' ? all : {}; } catch { return {}; }
  }
  function saveStore() {
    const all = readStore();
    all[currentKey] = {
      lyrics: String(data.lyrics || '').slice(0, 100000),
      translation: String(data.translation || '').slice(0, 100000),
      updatedAt: Date.now(),
    };
    const entries = Object.entries(all).sort((a, b) => (Number(b[1]?.updatedAt) || 0) - (Number(a[1]?.updatedAt) || 0));
    const bounded = {};
    let budget = 1_500_000;
    for (const [key, value] of entries) {
      if (Object.keys(bounded).length >= 30 || budget <= 0) break;
      const safe = {
        lyrics: String(value?.lyrics || '').slice(0, 100000),
        translation: String(value?.translation || '').slice(0, 100000),
        updatedAt: Number(value?.updatedAt) || 0,
      };
      const cost = key.length + safe.lyrics.length + safe.translation.length + 64;
      if (key.length > 8192 || cost > budget) continue;
      bounded[key] = safe;
      budget -= cost;
    }
    try { win.localStorage.setItem(storeKey, JSON.stringify(bounded)); }
    catch { notify('Lyrics could not be saved in local storage.'); }
  }
  function render() {
    const text = data[activeTab] || '';
    parsed = parseLyricsText(text); activeIndex = -1; content.replaceChildren();
    if (!text.trim()) {
      const p = doc.createElement('p'); p.className = 'lyrics-empty'; p.textContent = t('empty'); content.append(p); return;
    }
    if (!parsed.timed) {
      const p = doc.createElement('p'); p.className = 'lyrics-static'; p.textContent = text; content.append(p); return;
    }
    const frag = doc.createDocumentFragment();
    parsed.lines.forEach((line, index) => {
      const p = doc.createElement('p'); p.className = 'lyrics-line'; p.dataset.index = String(index); p.textContent = line.text || '♪'; frag.append(p);
    });
    content.append(frag); sync(mediaEl.currentTime || 0);
  }
  function sync(seconds) {
    if (!parsed.timed || !parsed.lines.length) return;
    let next = -1;
    for (let i = 0; i < parsed.lines.length; i++) { if (parsed.lines[i].time <= seconds + 0.08) next = i; else break; }
    if (next === activeIndex) return;
    activeIndex = next;
    content.querySelectorAll('.lyrics-line.is-active').forEach((node) => node.classList.remove('is-active'));
    if (next >= 0) {
      const node = content.querySelector('[data-index="' + next + '"]');
      if (node) {
        node.classList.add('is-active');
        const target = node.offsetTop - content.clientHeight / 2 + node.offsetHeight / 2;
        content.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
      }
    }
  }
  async function loadTrack() {
    const track = getTrack?.(), key = getKey(track);
    currentKey = key; data = { lyrics: '', translation: '' };
    // The panel works for any loaded media, video included: blocking video only
    // made the button look broken. With no track it explains the empty state.
    [els.edit, els.load, els.search].forEach((button) => { if (button) button.disabled = !track; });
    if (els.track) els.track.textContent = track ? trackLabel(track) : t('noTrack');
    if (!key) { render(); return; }
    const saved = readStore()[key];
    if (saved && typeof saved === 'object') data = { lyrics: String(saved.lyrics || ''), translation: String(saved.translation || '') };
    if (!data.lyrics && bridge?.getEmbeddedLyrics) {
      const filePath = track?.fullPath || track?.path || track?.filePath;
      if (filePath) {
        try { const embedded = await bridge.getEmbeddedLyrics(filePath); if (currentKey === key && typeof embedded === 'string' && embedded.trim()) data.lyrics = embedded.slice(0, 200000); }
        catch { /* embedded tags are optional; keep the panel usable */ }
      }
    }
    render();
  }
  function setTab(tab) {
    activeTab = tab === 'translation' ? 'translation' : 'lyrics';
    els.tabs.forEach((button) => { const on = button.dataset.lyricsTab === activeTab; button.classList.toggle('is-active', on); button.setAttribute('aria-pressed', String(on)); });
    render();
  }
  function applyLabels() {
    panel.dir = lang() === 'ar' ? 'rtl' : 'ltr';
    const title = panel.querySelector('[data-lyrics-title]');
    if (title) title.textContent = t('title');
    if (els.edit) els.edit.textContent = t('edit');
    if (els.load) els.load.textContent = t('load');
    if (els.search) els.search.textContent = t('search');
    if (els.tabs[0]) els.tabs[0].textContent = t('lyrics');
    if (els.tabs[1]) els.tabs[1].textContent = t('translation');
    if (els.save) els.save.textContent = lang() === 'ar' ? 'حفظ' : 'Save';
    if (els.cancel) els.cancel.textContent = lang() === 'ar' ? 'إلغاء' : 'Cancel';
    if (els.editor) els.editor.placeholder = lang() === 'ar' ? 'اكتب الكلمات أو الصقها هنا…' : 'Paste or write lyrics here…';
    if (els.close) els.close.setAttribute('aria-label', lang() === 'ar' ? 'إغلاق الكلمات' : 'Close lyrics');
    toggle.setAttribute('aria-label', lang() === 'ar' ? 'فتح الكلمات' : 'Open lyrics');
    toggle.title = t('lyrics');
    const toggleLabel = toggle.querySelector('[data-lyrics-label]');
    if (toggleLabel) toggleLabel.textContent = t('lyrics');
  }
  function open() { panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); applyLabels(); loadTrack(); }
  function close() { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); els.editorWrap.hidden = true; }
  function edit() { els.editor.value = data[activeTab] || ''; els.editorWrap.hidden = false; els.editor.focus(); }
  function save() { data[activeTab] = els.editor.value.slice(0, 200000); saveStore(); els.editorWrap.hidden = true; render(); notify(t('saved')); }
  function search() {
    const track = getTrack?.(); if (!track) { notify(t('missing')); return; }
    const query = [track.artist, track.title || track.name, 'lyrics'].filter(Boolean).join(' ');
    const url = 'https://www.google.com/search?q=' + encodeURIComponent(query);
    if (win?.open) win.open(url, '_blank', 'noopener,noreferrer');
  }
  toggle.addEventListener('click', open); els.close?.addEventListener('click', close);
  els.tabs.forEach((button) => button.addEventListener('click', () => setTab(button.dataset.lyricsTab)));
  els.edit?.addEventListener('click', edit); els.save?.addEventListener('click', save);
  els.cancel?.addEventListener('click', () => { els.editorWrap.hidden = true; });
  els.search?.addEventListener('click', search);
  els.load?.addEventListener('click', () => els.file?.click());
  els.file?.addEventListener('change', async () => {
    const file = els.file.files?.[0]; if (!file) return;
    if (file.size > 200000) { notify('Lyrics file is too large (200 KB max).'); els.file.value = ''; return; }
    try { data[activeTab] = (await file.text()).slice(0, 200000); saveStore(); render(); }
    catch { notify('Could not read this lyrics file.'); }
    els.file.value = '';
  });
  mediaEl.addEventListener('loadedmetadata', loadTrack);
  mediaEl.addEventListener('loadstart', loadTrack);
  const onEmptied = () => { if (!panel.hidden) { data = { lyrics: '', translation: '' }; render(); } };
  mediaEl.addEventListener('emptied', onEmptied);
  toggle.hidden = false;
  applyLabels();
  doc.addEventListener('aaz-lang-changed', applyLabels);
  void loadTrack();
  const onTimeUpdate = () => { if (!panel.hidden) sync(mediaEl.currentTime || 0); };
  const onKeyDown = (event) => { if (event.key === 'Escape' && !panel.hidden) close(); };
  mediaEl.addEventListener('timeupdate', onTimeUpdate);
  doc.addEventListener('keydown', onKeyDown);
  return { open, close, loadTrack, applyLabels, destroy() {
    toggle.removeEventListener('click', open);
    mediaEl.removeEventListener('timeupdate', onTimeUpdate);
    mediaEl.removeEventListener('loadedmetadata', loadTrack);
    mediaEl.removeEventListener('loadstart', loadTrack);
    mediaEl.removeEventListener('emptied', onEmptied);
    doc.removeEventListener('keydown', onKeyDown);
    doc.removeEventListener('aaz-lang-changed', applyLabels);
  } };
}
