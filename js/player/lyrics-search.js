const messages = {
  offline: ['لا يوجد اتصال بالإنترنت. تحقق من الاتصال وأعد المحاولة.', 'Offline. Check your connection and retry.'],
  timeout: ['انتهت مهلة البحث. أعد المحاولة.', 'Search timed out. Try again.'],
  service: ['خدمة الكلمات غير متاحة حالياً.', 'Lyrics service is unavailable.'],
  network: ['تعذّر الاتصال بخدمة الكلمات.', 'Could not reach the lyrics service.'],
  empty: ['لم نعثر على كلمات مطابقة.', 'No matching lyrics found.']
};

export async function searchLyrics(win, track, duration, pick) {
  const title = String(track.title || track.name || '').replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[_]+/g, ' ').trim();
  if (!title) return { issue: 'empty' };
  if (win.navigator?.onLine === false) return { issue: 'offline' };
  const params = new URLSearchParams({ track_name: title.slice(0, 200) });
  if (track.artist) params.set('artist_name', String(track.artist).slice(0, 200));
  const controller = new AbortController();
  const timer = win.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch('https://lrclib.net/api/search?' + params, {
      headers: { Accept: 'application/json' }, signal: controller.signal
    });
    if (!response.ok) return { issue: response.status === 404 ? 'empty' : 'service' };
    const records = await response.json();
    if (!Array.isArray(records)) return { issue: 'service' };
    const hit = pick(records, Number.isFinite(duration) ? duration : null);
    return hit?.text ? hit : { issue: 'empty' };
  } catch (error) {
    if (controller.signal.aborted) return { issue: 'timeout' };
    return { issue: error instanceof SyntaxError ? 'service' : 'network' };
  } finally {
    win.clearTimeout(timer);
  }
}

export function showSearchIssue(doc, panel, issue, track, lang, notify) {
  const ar = lang === 'ar';
  const message = (Object.hasOwn(messages, issue) ? messages[issue] : messages.empty)[ar ? 0 : 1];
  notify(message);
  const status = doc.createElement('div');
  status.className = 'lyrics-result';
  status.setAttribute('role', 'status');
  const text = doc.createElement('span');
  text.textContent = message;
  status.append(text);
  if (issue !== 'offline') {
    const copy = doc.createElement('button');
    copy.type = 'button';
    copy.className = 'playerUIBtn';
    copy.textContent = ar ? 'نسخ عبارة البحث' : 'Copy search terms';
    copy.onclick = async () => {
      const query = [track.artist, track.title || track.name, ar ? 'كلمات' : 'lyrics'].filter(Boolean).join(' ');
      try {
        await doc.defaultView.navigator.clipboard.writeText(query);
        copy.textContent = ar ? 'تم النسخ' : 'Copied';
      } catch {
        text.textContent = query;
        text.style.userSelect = 'text';
      }
    };
    status.append(copy);
  }
  panel.querySelector('.lyrics-result')?.remove();
  panel.querySelector('#lyricsContent').before(status);
}
