import {createStorageManager} from '../modules/storage-manager.js';
import {sanitizeSubtitleStyle} from '../modules/subtitle-style.js';
import {attachDesktopBridge} from '../core/desktop-bridge.js';
import {applyAndroidRules} from '../core/android-rules.js';
import {worlds} from '../player/worlds.js';
import {drawThemeSpectrum} from '../player/theme-visualizer.js';
import {items,displayName,resume,nextIndex,parseCues,atTime,clamp,presets} from './model.js';
import {$,tr,notice} from './ui.js';

applyAndroidRules();
export const api=attachDesktopBridge();
export const native=api?.native;
export const store=createStorageManager();
export const state=store.load();
export const settings=state.playbackSettings;
const root=document.documentElement;
const defaults={lang:'ar',skin:'foliage',theme:'dark',density:'comfortable',skip:10,quiet:false,viz:true,
  preset:'Standard',tools:presets.Standard,autoPip:true,gestures:true,advance:true,history:true,
  titleSize:23,iconSize:24,glow:35,opacity:70,advanced:false,adaptive:false,font:'Cairo',
  mix:{balance:0},style:sanitizeSubtitleStyle({}),offset:0,cc:true,autoSub:true};
function read(){
  let saved={};
  try{saved=JSON.parse(localStorage.getItem('hamza.android.ui')||'{}')}catch{}
  return {...defaults,...saved};
}
export const pref=read();
export const live={
  queue:[],current:null,playing:false,position:0,duration:0,width:0,height:0,
  rate:settings.defaultPlaybackRate,volume:Math.min(1,settings.defaultVolume),aspect:settings.defaultAspectRatio,
  tracks:{audio:[],text:[]},subtitles:[],embedded:'',ab:[],zoom:1,dx:0,dy:0,light:.5,
  fullscreen:false,pip:false,peaks:[],seeking:false,ready:false,busy:false
};
export const events=new EventTarget();
export const emit=event=>events.dispatchEvent(new Event(event));
export const on=(event,cb)=>events.addEventListener(event,cb);
export function save(){
  if(!store.save(state)){notice(tr('مساحة الحفظ غير كافية','Insufficient storage'));return false}
  return true;
}
export function design(){
  const world=worlds.find(w=>w.id===pref.skin)||worlds[0];
  root.lang=pref.lang;root.dir=pref.lang==='ar'?'rtl':'ltr';
  root.dataset.skin=world.id;root.dataset.theme=pref.theme;root.dataset.density=pref.density;
  root.classList.toggle('quiet',pref.quiet);
  const light=pref.theme==='light';
  const css=getComputedStyle(root);
  for(const [k,v] of Object.entries({tone:world.color,accent:light?css.getPropertyValue('--ink'):world.color,
      face:pref.font,title:pref.titleSize+'px',size:pref.iconSize+'px',glow:pref.glow/100,
      detail:pref.opacity/100})){
    root.style.setProperty('--'+k,v);
  }
  api?.setSystemBarStyle(css.getPropertyValue(light?'--light':'--night').trim(),light);
  api?.setAutoPip(pref.autoPip);
  emit('design');
}
export function remember(){
  try{
    localStorage.setItem('hamza.android.ui',JSON.stringify(pref));
    for(const k of ['skin','theme','lang'])localStorage.setItem('hamza_'+k,pref[k]);
  }catch{notice(tr('تعذّر حفظ الإعدادات','Settings could not be saved'))}
}
export function mix(){
  native?.mix({...pref.mix,gains:state.eqGains});
}
export function all(){return items(state.mediaLibrary.folders.flatMap(f=>f.items))}
export function collect(entries,path='picked',name=''){
  const tracks=items(entries);if(!tracks.length)return [];
  const folders=state.mediaLibrary.folders,old=folders.find(f=>f.path===path);
  const folder={name,path,addedAt:old?.addedAt||Date.now(),lastScannedAt:Date.now(),
    items:path==='picked'?items([...tracks,...old?.items||[]]):tracks};
  if(old)Object.assign(old,folder);else folders.push(folder);
  return tracks;
}
export function star(t){
  if(state.starredKeys.includes(t.key))state.starredKeys=state.starredKeys.filter(k=>k!==t.key);
  else state.starredKeys.push(t.key);
  save();emit('library');emit('controls');
}
export function session(){
  if(!live.current)return;
  api?.updateMediaSession({title:displayName(live.current),artist:live.current.artist||'همزة',
    isPlaying:live.playing,positionMs:live.position*1000,durationMs:live.duration*1000});
}
let lastSave=0,lastSession=0,serial=0;
export function checkpoint(done=false){
  const t=live.current;
  if(!t||!live.ready)return;
  const p=live.position,d=live.duration;
  if(!done&&p>2&&(!d||d-p>2))state.progressByKey[t.key]={time:p,duration:d,updatedAt:Date.now()};
  else delete state.progressByKey[t.key];
  const h=state.watchHistory.find(h=>h.id===t.key);
  if(h&&settings.recordWatchHistory)Object.assign(h,{lastTime:done?0:p,duration:d,completed:done});
  state.currentTime=done?0:p;
  lastSave=Date.now();save();
}
export function persistQueue(){
  state.nativeTrackPaths=live.queue.map(t=>t.fullPath);
  state.trackKey=live.current?.key;state.trackName=live.current?.name;state.trackFullPath=live.current?.fullPath;
  save();emit('library');
}
export async function play(t,queue=live.queue,expand=true,start){
  if(!t||!native?.available()){notice(tr('محرك أندرويد غير متاح','Android engine unavailable'));return}
  checkpoint();
  const id=++serial;
  const position=start??resume(state,t);
  Object.assign(live,{current:t,queue,playing:false,position,duration:t.duration||0,
    width:0,height:0,zoom:1,dx:0,dy:0,tracks:{audio:[],text:[]},subtitles:[],embedded:'',
    ab:[],ready:false,seeking:false,busy:true,peaks:[]});
  if(t.kind!=='video')live.fullscreen=false;
  state.currentTime=position;
  persistQueue();
  emit('track');if(expand)emit('expand');
  const ok=await native.load({uri:t.fullPath,name:t.name,startMs:position*1000,autoPlay:true});
  if(serial!==id)return;
  if(!ok){failure();return}
  native.setVolume(live.volume);native.setRate(live.rate);mix();
  if(t.kind==='video'&&pref.autoSub){
    const sidecar=await api.findNearbySubtitle(t.fullPath,settings.defaultSubtitleLang,pref.lang).catch(()=>null);
    if(id===serial&&sidecar?.text&&!live.subtitles.length){live.subtitles=parseCues(sidecar.text);emit('time')}
  }
}
export function step(delta,ended=false){
  const q=live.queue;
  if(!live.current||!q.length)return;
  const i=nextIndex(q.indexOf(live.current),q.length,delta,state.repeatMode,state.shuffle,ended);
  if(i<0||ended&&!pref.advance&&state.repeatMode!=='one'){
    live.playing=false;live.busy=false;live.position=live.duration;session();emit('controls');return;
  }
  play(q[i],q,false,ended?0:undefined);
}
export function seek(value){
  live.position=clamp(value,0,live.duration||0);live.seeking=false;
  native.seek(live.position);emit('time');session();
}
export function pauseOrPlay(){
  if(!live.current)return;
  if(live.playing)native.pause();
  else if(!live.ready&&!live.busy)play(live.current,live.queue,false);
  else {if(live.duration&&live.position>=live.duration-.15)seek(0);native.play()}
}
function failure(){
  live.playing=false;live.busy=false;live.ready=false;session();emit('controls');
  notice(tr('تعذّر التشغيل. افتح الملف من جديد أو راجع صيغته.','Playback failed. Reopen the file or check its format.'));
}
function receive(e){
  if(!live.current)return;
  const t=live.current;
  switch(e.type){
    case 'ready':
      live.ready=true;live.busy=false;live.duration=e.duration||live.duration;
      t.duration=live.duration;
      if(settings.recordWatchHistory){
        const h={id:t.key,fullPath:t.fullPath,kind:t.kind,name:t.name,title:displayName(t),lastPlayedAt:Date.now(),duration:live.duration};
        state.watchHistory=[h,...state.watchHistory.filter(x=>x.id!==t.key)].slice(0,200);
      }
      save();emit('library');emit('controls');
      // fall through
    case 'videosize':
      if(e.videoWidth&&e.videoHeight){live.width=e.videoWidth;live.height=e.videoHeight;emit('surface')}
      break;
    case 'state':
      live.busy=!!e.buffering;
      if(!e.buffering){
        live.playing=!!e.playing;
        if(!live.playing)checkpoint();
        session();
      }
      emit('controls');break;
    case 'seeked':
    case 'position':
      if(!live.seeking&&Number.isFinite(e.position))live.position=e.position;
      if(e.duration>0)live.duration=e.duration;
      if(e.spectrum)live.peaks=e.spectrum;
      if(Date.now()-lastSave>12000)checkpoint();
      if(live.playing&&Date.now()-lastSession>5000){session();lastSession=Date.now()}
      emit('time');break;
    case 'ended':if(live.ready){checkpoint(true);live.ready=false;step(1,true)}break;
    case 'tracks':live.tracks=e;break;
    case 'cue':live.embedded=e.text||'';emit('time');break;
    case 'error':failure();break;
  }
}
export function subtitle(){
  const time=live.position-pref.offset;
  const c=live.subtitles[atTime(live.subtitles,time)];
  return !pref.cc?'':live.subtitles.length?(c&&time<c.to?c.text:''):live.embedded;
}
export function stop(){
  checkpoint();serial++;native?.release();live.playing=false;session();
  Object.assign(live,{current:null,queue:[],ready:false,busy:false,fullscreen:false,position:0,duration:0});
  state.currentTime=0;persistQueue();emit('collapse');emit('controls');
}
export function bind(){
  native?.onEvent(receive);
  api?.onMediaAction(action=>{
    if(action==='next'||action==='prev')step(action==='next'?1:-1);
    if(action==='stop')stop();
    if(action==='pause')native.pause();
    if(action==='play')pauseOrPlayIfStopped();
  });
  function pauseOrPlayIfStopped(){if(!live.playing)pauseOrPlay()}
  api?.onPipChange(value=>{live.pip=!!value;emit('surface')});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint();else emit('surface')});
  window.addEventListener('pagehide',()=>checkpoint());
}

export function drawSpectrum(canvas,levels=[],t=0){
  const dpr=Math.min(2,devicePixelRatio||1),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
  if(!w||!h)return;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,w,h);ctx.save();
  const bands=n=>Array.from({length:n},(_,i)=>{
    const pos=i*4/(n-1),j=Math.floor(pos),f=pos-j;
    return levels.length?(levels[j]*(1-f)+(levels[j+1]||0)*f):.45+.23*Math.cos(8*Math.PI*i/n)+.15*Math.sin(6*Math.PI*i/n);
  });
  drawThemeSpectrum({ctx,w,areaH:h,dpr,S:{bands,t,bass:levels[0]||.3},colors:{isLight:pref.theme==='light'}});
  ctx.restore();
}
