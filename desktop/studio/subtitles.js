// Validate before normalizing. Otherwise invalid minutes and seconds roll
// into the next hour and a broken file can replace a working track.
const timing = /^(\S+)\s*-->\s*(\S+)(.*)$/;
const stamp = /^(?:(\d{1,}):)?([0-5]\d):([0-5]\d)[,.](\d{1,3})$/;

function milliseconds(input) {
  const m = stamp.exec(input);
  if (!m) return NaN;
  const total = (Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000;
  return Number.isSafeInteger(total) ? total + Number(m[4].padEnd(3, '0')) : NaN;
}

function timestamp(ms) {
  const two = n => String(Math.floor(n)).padStart(2, '0');
  return two(ms / 3600000) + ':' + two(ms / 60000 % 60) + ':' +
    two(ms / 1000 % 60) + '.' + String(ms % 1000).padStart(3, '0');
}

export function readCues(source) {
  const input = String(source || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const blocks = input.trim().split(/\n[ \t]*\n+/);
  const cues = [];
  let rejected = 0;
  for (const block of blocks) {
    if (/^(WEBVTT|NOTE|STYLE|REGION)(?:\s|$)/.test(block)) continue;
    const lines = block.split('\n');
    const index = lines[0].includes('-->') ? 0 : 1;
    const match = timing.exec((lines[index] || '').trim());
    const start = match && milliseconds(match[1]);
    const end = match && milliseconds(match[2]);
    const text = lines.slice(index + 1).join('\n').trim();
    if (!match || !(start < end) || !text.replace(/<[^>]*>/g, '').trim()) {
      rejected++;
      continue;
    }
    cues.push(timestamp(start) + ' --> ' + timestamp(end) + match[3] + '\n' + text);
  }
  return { vtt: 'WEBVTT\n\n' + cues.join('\n\n') + '\n', count: cues.length, rejected };
}

// Stage a hidden text track. Commit it only after WebView2 accepts its cues.
export function stageCues(media, result, label, current, accept, fail) {
  const track = document.createElement('track');
  const url = URL.createObjectURL(new Blob([result.vtt], { type: 'text/vtt;charset=utf-8' }));
  let done = false;
  function finish(ok) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    const active = current() && track.parentNode === media;
    if (ok && active && track.track.cues?.length) {
      accept(track, url);
    } else {
      track.remove();
      URL.revokeObjectURL(url);
      if (active) fail();
    }
  }
  const timer = setTimeout(() => finish(false), 8000);
  track.kind = 'subtitles';
  track.label = label;
  track.addEventListener('load', () => finish(true), { once: true });
  track.addEventListener('error', () => finish(false), { once: true });
  track.src = url;
  media.append(track);
  track.track.mode = 'hidden';
}
