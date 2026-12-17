// Process playback only. Keep an untouched path when the shortcuts are off.
export const defaults = { repair:false, normalize:false, mono:false, swap:false, compress:false, balance:0, delay:0 };
export const enabled = settings => Object.values(settings).some(Boolean);

export function matrix(settings, side = '') {
  const pan = settings.balance / 100;
  const left = Math.min(1, 1 - pan), right = Math.min(1, 1 + pan);
  if (settings.repair && side === 'left') return [left, 0, right, 0];
  if (settings.repair && side === 'right') return [0, left, 0, right];
  if (settings.mono) return [left / 2, left / 2, right / 2, right / 2];
  return settings.swap ? [0, left, right, 0] : [left, 0, 0, right];
}

export function detector() {
  let candidate = '', count = 0;
  return (l, r) => {
    // Ignore silence and isolated pans. Release as soon as stereo returns.
    const side = l > .003 && r < l * .01 ? 'left' : r > .003 && l < r * .01 ? 'right' : '';
    if (side !== candidate) { candidate = side; count = 0; }
    return ++count >= 6 ? side : '';
  };
}

export function channelGraph(ctx, source, output, media, initial) {
  const stereo = ctx.createGain();
  stereo.channelCount = 2;
  stereo.channelCountMode = 'explicit'; // mono inputs are duplicated before splitting
  stereo.channelInterpretation = 'speakers';
  const split = stereo.connect(ctx.createChannelSplitter(2));
  const merge = ctx.createChannelMerger(2);
  const gains = Array.from({length:4}, (_, i) => {
    const gain = ctx.createGain();
    split.connect(gain, i % 2);
    gain.connect(merge, 0, Math.floor(i / 2));
    return gain.gain;
  });
  const meters = [0, 1].map(i => {
    const tap = ctx.createAnalyser();
    tap.fftSize = 4096;
    split.connect(tap, i);
    return tap;
  });
  const samples = new Float32Array(meters[0].fftSize);
  const level = merge.connect(ctx.createGain());
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -22;
  compressor.ratio.value = 3;
  compressor.attack.value = .006;
  compressor.release.value = .22;
  let delay;
  function reconnect() {
    source.disconnect();
    level.disconnect();
    compressor.disconnect();
    delay?.disconnect();
    delay = null;
    if (route === 'dry') {
      source.connect(output);
      return;
    }
    source.connect(stereo);
    const tail = settings.compress ? level.connect(compressor) : level;
    if (settings.delay) {
      delay = ctx.createDelay(1.5);
      delay.delayTime.value = settings.delay / 1000;
      tail.connect(delay).connect(output);
    } else tail.connect(output);
  }
  let settings, timer, side = '', detect = detector(), route = '';
  const smooth = (param, value, duration = .012) => param.setTargetAtTime(value, ctx.currentTime, duration);
  function mix(immediate = false) {
    matrix(settings, side).forEach((value, i) => {
      if (immediate) {
        gains[i].cancelScheduledValues(ctx.currentTime);
        gains[i].value = value;
      }
      else smooth(gains[i], value);
    });
  }
  function measure() {
    let peak = 0;
    const [l, r] = meters.map(tap => {
      tap.getFloatTimeDomainData(samples);
      let power = 0;
      for (const sample of samples) {
        power += sample * sample;
        peak = Math.max(peak, Math.abs(sample));
      }
      return Math.sqrt(power / samples.length);
    });
    const next = settings.repair ? detect(l, r) : '';
    if (side !== next) { side = next; mix(); }
    if (settings.normalize) {
      const rms = Math.max(l, r);
      const target = rms < .003 ? 1 : Math.max(.25, Math.min(2, .14 / rms, .94 / peak));
      smooth(level.gain, target, target < level.gain.value ? .04 : .55);
    }
  }
  function monitor() {
    clearInterval(timer);
    if (!media.paused && !media.ended && (settings.repair || settings.normalize)) {
      timer = setInterval(measure, 100);
    }
  }
  function reset() {
    if (delay) reconnect();
    detect = detector();
    side = '';
    mix();
    smooth(level.gain, 1);
    monitor();
  }
  function apply(value) {
    settings = {...value};
    const next = !enabled(settings) ? 'dry' : settings.compress ? 'compressed' : 'mixed';
    if (!settings.repair) { side = ''; detect = detector(); }
    mix(!route || route === 'dry');
    if (!settings.normalize) smooth(level.gain, 1);
    if (route !== next || Boolean(delay) !== Boolean(settings.delay)) {
      route = next;
      reconnect();
    } else if (delay) {
      smooth(delay.delayTime, settings.delay / 1000);
    }
    monitor();
  }
  apply(initial);
  for (const event of ['play','pause','ended']) media.addEventListener(event, monitor);
  for (const event of ['emptied','loadedmetadata','seeking']) media.addEventListener(event, reset);
  return apply;
}

export function mountChannels(drawer, onChange, report) {
  const settings = {...defaults};
  const key = 'playerUI.channels.v1';
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const name of Object.keys(settings)) {
      if (typeof defaults[name] === 'boolean') settings[name] = saved?.[name] === true;
    }
    if (Number.isInteger(saved?.balance)) settings.balance = Math.max(-100, Math.min(100, saved.balance));
    if (Number.isInteger(saved?.delay)) settings.delay = Math.max(0, Math.min(1500, saved.delay));
  } catch (err) { report('channels.load', err); }
  const panel = document.createElement('div');
  panel.className = 'channelTools';
  drawer.querySelector('.eq-top').after(panel);
  const items = [
    ['repair','إصلاح الصوت من جهة واحدة','Fix one-sided audio'],
    ['normalize','تسوية تلقائية للصوت','Auto level'],
    ['compress','تقليل الفرق بين العالي والهادئ','Compress dynamic range'],
    ['mono','صوت أحادي','Mono'],
    ['swap','تبديل اليمين واليسار','Swap channels'],
    ['balance','التوازن','Balance'],
    ['delay','تأخير الصوت','Audio delay']
  ];
  function save() {
    try { localStorage.setItem(key, JSON.stringify(settings)); }
    catch (err) { report('channels.save', err); }
  }
  const views = items.map(([name, ar, en]) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.id = 'channel-' + name;
    const title = document.createElement('span');
    const amount = document.createElement('output');
    const range = typeof defaults[name] === 'number';
    if (range) {
      input.type = 'range';
      input.dir = 'ltr';
      input.min = name === 'delay' ? 0 : -100;
      input.max = name === 'delay' ? 1500 : 100;
      input.step = name === 'delay' ? 10 : 1;
      amount.htmlFor = input.id;
      label.append(title, input, amount);
      input.ondblclick = () => { input.value = '0'; input.oninput(); save(); };
    } else {
      input.type = 'checkbox';
      label.append(input, title);
    }
    panel.append(label);
    input.oninput = () => {
      settings[name] = range ? Number(input.value) : input.checked;
      render();
      onChange();
    };
    input.onchange = save;
    return arabic => {
      title.textContent = arabic ? ar : en;
      input.setAttribute('aria-label', title.textContent);
      if (range) {
        const n = settings[name];
        input.value = n;
        amount.textContent = name === 'delay' ? n + (arabic ? ' مللي ث' : ' ms') :
          n === 0 ? (arabic ? 'وسط' : 'Center') : (n < 0 ? (arabic ? 'يسار ' : 'L ') : (arabic ? 'يمين ' : 'R ')) + Math.abs(n) + '%';
        input.setAttribute('aria-valuetext', amount.textContent);
      } else {
        input.checked = settings[name];
        input.disabled = name === 'swap' && settings.mono;
      }
    };
  });
  function render() {
    const ar = document.documentElement.lang === 'ar';
    panel.dir = ar ? 'rtl' : 'ltr';
    for (const view of views) view(ar);
  }
  new MutationObserver(render).observe(document.documentElement, { attributes:true, attributeFilter:['lang'] });
  render();
  return { settings, reset() { Object.assign(settings, defaults); render(); save(); onChange(); } };
}
