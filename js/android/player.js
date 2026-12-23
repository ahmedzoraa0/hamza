import {$,el,button,icon,notice,tr,progress,closeAll} from './ui.js';
import {live as s,state,pref,native,api,star,step,pauseOrPlay,on,drawSpectrum,seek,subtitle} from './session.js';
import {picture,clock,clamp,displayName} from './model.js';
import {gestures} from './gestures.js';
const root=$('player'),stage=$('mediaStage'),bar=$('seek'),panel=$('videoFrame');
let lastRect='',lastVisible,immersive=false,preview=null,hide,fade,reset,raf,artId=0;
export const expanded=()=>!root.hidden;
const video=()=>s.current?.kind==='video';
export function collapse(){
  if(!expanded())return;
  s.fullscreen=false;root.hidden=true;$('home').hidden=false;
  reset?.();surface();controls();
}
export function expand(){
  if(!s.current)return;
  closeAll();root.hidden=false;$('home').hidden=true;
  controls();surface();keys(true);
}
function full(){
  s.fullscreen=!s.fullscreen;
  if(!s.fullscreen){s.zoom=1;s.dx=s.dy=0}
  controls();surface();keys(true);
}
function keys(show){
  clearTimeout(hide);
  root.classList.toggle('conceal',!show&&s.fullscreen);
  if(show&&s.playing&&s.fullscreen)hide=setTimeout(()=>{if(s.seeking||$('drawer').open)keys(true);else keys(false)},3400);
}
function surface(){
  const show=video()&&expanded(),fs=show&&(s.fullscreen||s.pip);
  root.classList.toggle('cinema',fs);root.classList.toggle('pip',s.pip);
  root.classList.toggle('video',show);
  if(!fs)root.classList.remove('conceal');
  panel.hidden=!show;$('record').hidden=show;
  if(show!==lastVisible){
    native?.setVideoVisible(show);api?.setVideoMode(show);lastVisible=show;lastRect='';
    if(!show)api?.resetBrightness();
  }
  if(immersive!==fs){
    immersive=fs;api?.setImmersiveFullscreen(fs);
    if(!fs)api?.setOrientation('auto');
  }
  if(show){
    const box=panel.getBoundingClientRect();
    if(!box.width||!box.height)return;
    const rect=picture(box,s.width,s.height,s.aspect,s.zoom,s.dx,s.dy);
    const key=JSON.stringify([rect,box,devicePixelRatio]);
    if(key!==lastRect){native?.setRect(rect,devicePixelRatio,box);lastRect=key}
    // Mask only the letterboxes so the transparent center exposes the native video.
    const side=Math.max(0,(box.width-rect.width)/2),top=Math.max(0,(box.height-rect.height)/2);
    panel.style.borderWidth=top+'px '+side+'px';
    panel.style.setProperty('--raise',Math.max(0,155-top)+'px');
    const sub=$('sub'),st=pref.style,px=Math.min(box.height,rect.height),py=Math.min(box.width,rect.width);
    const k=clamp(Math.min(px/480,py/460),.53,2.2);
    sub.style.setProperty('--baseline',st.bottomOffset+'%');
    Object.assign(sub.style,{fontSize:clamp(st.fontSize*k,12,px*.24)+'px',
      fontWeight:st.fontWeight,color:st.textColor,fontFamily:st.fontFamily,
      textShadow:'0 1px '+st.shadowBlur+'px '+st.outlineColor,webkitTextStroke:st.outlineWidth*k+'px '+st.outlineColor});
    Object.assign(sub.firstElementChild.style,{background:st.bgColor+Math.round(st.bgOpacity*2.55).toString(16).padStart(2,'0'),
      borderRadius:st.borderRadius+'px',border:st.borderWidth+'px solid '+st.borderColor});
    time();
  }
  visual();
}
let prev=0,levels=[];
function visual(){
  cancelAnimationFrame(raf);
  if(!expanded()||video()||document.hidden)return;
  const canvas=$('spectrum');
  canvas.hidden=!pref.viz&&!$('art').hidden;
  if(canvas.hidden)return;
  const frame=t=>{
    if(t-prev>45||!s.playing||pref.quiet){
      prev=t;
      levels=s.peaks.map((p,i)=>(levels[i]??p)*.7+p*.3);
      drawSpectrum(canvas,pref.quiet||!pref.viz?[]:levels,pref.quiet?0:t/1000);
    }
    if(s.playing&&!pref.quiet&&pref.viz&&!document.hidden)raf=requestAnimationFrame(frame);
  };
  prev=-100;frame(performance.now());
}
function info(message){
  const n=$('indicator');n.hidden=false;n.textContent=message;
  clearTimeout(fade);fade=setTimeout(()=>n.hidden=true,900);
}
export function skip(d){seek(s.position+d*pref.skip);info((d>0?'+':'−')+pref.skip+' '+tr('ث','s'))}
export function setVolume(n){s.volume=n;native.setVolume(n);info(Math.round(n*100)+'%')}
function time(){
  if(!s.current)return;
  const pos=preview??s.position;
  if(!s.seeking){bar.max=s.duration||1;bar.value=pos;progress(bar)}
  $('elapsed').textContent=clock(pos);$('duration').textContent=clock(s.duration);
  $('mini').style.setProperty('--pct',clamp(pos/(s.duration||1)*100,0,100)+'%');
  if(video()){
    const line=subtitle(),sub=$('sub');
    if(sub.firstChild.textContent!==line)sub.firstChild.textContent=line;
    sub.hidden=!line;
  }
}
let actions;
function controls(){
  const t=s.current,mini=$('mini');
  mini.hidden=!t;mini.replaceChildren();
  if(!t)return;
  const action=s.playing?'pause':'play',label=s.playing?tr('إيقاف مؤقت','Pause'):tr('تشغيل','Play');
  const next=tr('التالي','Next'),previous=tr('السابق','Previous');
  const title=displayName(t),starred=state.starredKeys.includes(t.key);
  const open=button(mini,t.kind,title,expand,'miniName');open.lastChild.dir='auto';
  button(mini,action,label,pauseOrPlay);
  if(s.queue.length>1)button(mini,'next',next,()=>step(1));
  if(!expanded()){time();return}
  const now=$('now'),track=$('track'),transport=$('transport'),tools=$('tools'),v=$('videoKeys');
  for(const n of [now,track,transport,tools,v])n.replaceChildren();
  button(now,'down',tr('تصغير','Minimize'),()=>s.fullscreen?full():collapse());
  el('b',now,'',s.fullscreen?title:s.busy?tr('جارٍ التحميل…','Loading…'):tr('قيد التشغيل','Now playing')).dir='auto';
  button(now,'more',tr('المزيد','More'),()=>actions('more'));
  const text=el('div',track);
  el('h2',text,'',title).dir='auto';
  el('small',text,'',t.artist||t.album||t.name.split('.').pop().toUpperCase()).dir='auto';
  button(track,'heart',tr('المفضلة','Favourite'),()=>star(t)).setAttribute('aria-pressed',starred);
  bar.setAttribute('aria-label',tr('موضع التشغيل','Playback position'));
  button(transport,'prev',previous,()=>step(-1));
  button(transport,'minus',tr('ترجيع','Back')+' '+pref.skip,()=>skip(-1));
  button(transport,action,label,pauseOrPlay).classList.add('mainPlay');
  button(transport,'plus',tr('تقديم','Forward')+' '+pref.skip,()=>skip(1));
  button(transport,'next',next,()=>step(1));
  const list=video()?['cc','full',...pref.tools.filter(k=>!['full','cc'].includes(k))]:pref.tools.filter(k=>!['full','pip','cc'].includes(k));
  const names={lyrics:tr('الكلمات','Lyrics'),queue:tr('القائمة','Queue'),eq:tr('معادل الصوت','Equalizer'),
    speed:tr('السرعة','Speed'),mark:tr('العلامات','Bookmarks'),ab:tr('تكرار جزء','A–B loop'),sleep:tr('المؤقت','Timer'),
    info:tr('التفاصيل','Details'),full:tr('ملء الشاشة','Fullscreen'),cc:tr('الترجمة','Subtitles'),pip:tr('صورة داخل صورة','Picture in picture')};
  button(tools,'shuffle',tr('عشوائي','Shuffle'),()=>actions('shuffle')).setAttribute('aria-pressed',state.shuffle);
  for(const k of list){
    const b=button(tools,k==='sleep'?'clock':k,names[k],()=>k==='full'?full():actions(k));
    if(k==='speed'||k==='ab')b.textContent=k==='speed'?s.rate+'×':'A–B';
    if(k==='ab')b.setAttribute('aria-pressed',!!s.ab.length);
  }
  const repeat=button(tools,'repeat',tr('تكرار','Repeat'),()=>actions('repeat'));
  repeat.setAttribute('aria-pressed',state.repeatMode!=='off');
  if(state.repeatMode==='one')repeat.classList.add('once');
  if(video()){
    button(v,'cc',names.cc,()=>actions('cc'));
    button(v,'rotate',tr('تدوير','Rotate'),()=>api.rotateScreenNow());
    button(v,'pip',names.pip,()=>actions('pip'));
    button(v,s.fullscreen?'exit':'full',s.fullscreen?tr('خروج','Exit'):names.full,full);
  }
  time();visual();
  if(s.fullscreen)keys(true);
}
async function trackChanged(){
  reset?.();clearTimeout(fade);$('indicator').hidden=true;preview=null;levels=[];
  const t=s.current,id=++artId,art=$('art');
  art.hidden=true;art.removeAttribute('src');root.style.removeProperty('--cover');
  controls();surface();
  if(!video()&&t.artworkPath){
    const url=await api.getEmbeddedArtwork(t.artworkPath).catch(()=>null);
    if(id!==artId||!url?.startsWith('data:image/'))return;
    art.onload=()=>{
      if(id!==artId)return;
      art.hidden=false;
      if(pref.adaptive){
        const c=document.createElement('canvas');c.width=c.height=1;
        const ctx=c.getContext('2d');ctx.drawImage(art,0,0,1,1);
        root.style.setProperty('--cover','rgb('+[...ctx.getImageData(0,0,1,1).data.slice(0,3)].join(',')+')');
      }
      visual();
    };
    art.src=url;
  }
}
export function setupPlayer(run){
  actions=run;
  bar.oninput=()=>{s.seeking=true;preview=Number(bar.value);progress(bar);time();keys(true)};
  bar.onchange=()=>{preview=null;seek(Number(bar.value))};
  bar.onpointercancel=()=>{s.seeking=false;preview=null;time()};
  bar.addEventListener('pointerup',()=>requestAnimationFrame(()=>{
    if(s.seeking&&preview!=null){preview=null;seek(Number(bar.value))}
  }));
  root.addEventListener('pointerdown',()=>{if(s.fullscreen&&!root.classList.contains('conceal'))keys(true)});
  reset=gestures(stage,{
    enabled:()=>video()&&pref.gestures,playing:()=>s.playing,
    get time(){return s.position},get zoom(){return s.zoom},get dx(){return s.dx},get dy(){return s.dy},
    get volume(){return s.volume},get light(){return s.light},get duration(){return s.duration},
    pan(x,y){s.dx=x;s.dy=y;surface()},
    scale(value){s.zoom=value;s.dx=s.dy=0;surface();info(value.toFixed(1)+'×')},
    preview(pos){s.seeking=true;preview=clamp(pos,0,s.duration);info(clock(preview))},
    commit(cancel){if(!cancel&&preview!=null)seek(preview);preview=null;s.seeking=false;time()},
    boost(on){native.setRate(on?2:s.rate);info((on?2:s.rate)+'×')},
    brightness(n){s.light=n;api.setScreenBrightness(n);info('☀ '+Math.round(n*100)+'%')},
    setVolume,skip,showKeys(){if(s.fullscreen)keys(root.classList.contains('conceal'));else pauseOrPlay()}
  });
  stage.onclick=e=>{if(video()&&!pref.gestures&&!e.target.closest('button'))keys(root.classList.contains('conceal'))};
  on('track',trackChanged);on('controls',controls);on('surface',surface);on('time',time);
  on('expand',expand);on('collapse',collapse);
  on('design',()=>{controls();lastVisible=undefined;surface()});
  new ResizeObserver(surface).observe(stage);
  window.addEventListener('resize',()=>requestAnimationFrame(surface));
  document.addEventListener('visibilitychange',visual);
  return ()=>{if(!expanded())return false;if(s.fullscreen)full();else collapse();return true};
}
