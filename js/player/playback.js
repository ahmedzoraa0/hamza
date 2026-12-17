import { report } from './diagnostics.js';
// One playback owner per tab. Discard results from older loads, including A -> B -> A.
function retire(job){
  if(job&&window.__TAURI_INTERNALS__)void invoke('player_retire',{job}).catch(error => report('conversion.retire', error));
}
let active;
const invoke=(cmd,args)=>(window.__TAURI__||window.parent.__TAURI__).core.invoke(cmd,args);
function native(path,action,options={}){
  return (window.__TAURI__||window.parent.__TAURI__).core.invoke('player_media',{path,action,...options});
}
const msg=(ar,en)=>document.documentElement.lang==='ar'?ar:en;
export function beginPlayback(track,player,source,autoPlay,startTime,current,notify){
  stopConversion();
  const abort=new AbortController(),signal=abort.signal;
  const url=source;
  const session=active={track,player,current,notify,abort,autoPlay,startTime,source:url,original:source,
    level:url===source?0:1,busy:false,elapsed:0,firstFrame:false,verifiedAudio:false};
  let timer;
  const on=(name,fn)=>player.addEventListener(name,fn,{signal});
  const stop=()=>clearTimeout(timer);
  signal.addEventListener('abort',stop);
  function check(){
    stop();
    if(!owns(session)||session.busy||player.paused||player.ended||player.seeking||document.hidden)return;
    const quality=player.getVideoPlaybackQuality?.();
    const decoded=quality?quality.totalVideoFrames-quality.droppedVideoFrames:player.webkitDecodedFrameCount;
    if(player.videoWidth>0 && player.videoHeight>0 && (decoded===undefined||decoded>0))session.firstFrame=true;
    if(!session.firstFrame && ((!player.videoWidth&&player.readyState>=2)||(player.readyState>=2&&session.elapsed>=2000)||session.elapsed>=8000)){
      if(session.level>=2){notify(msg('تعذّر عرض الصورة لهذا الملف','No video frames available for this file'));return}
      void recoverPlayback(track,'picture');return;
    }
    if(!session.verifiedAudio && session.firstFrame && player.webkitAudioDecodedByteCount===0 && !player.muted && player.currentTime>2){
      session.verifiedAudio=true;
      native(track.fullPath,'info').then(raw=>{
        if(owns(session)&&!player.paused&&player.webkitAudioDecodedByteCount===0&&JSON.parse(raw).streams?.some(s=>s.codec_type==='audio'))return recoverPlayback(track,'sound');
      }).catch(error => report('playback.preview', error));
    }
    if(!session.firstFrame||(!session.verifiedAudio&&player.webkitAudioDecodedByteCount===0)){
      session.elapsed+=1000;timer=setTimeout(check,1000);
    }
  }
  if(track.kind==='video'&&track.fullPath){
    function arm(){
      stop();session.elapsed=0;
      if(!player.paused&&!session.busy&&!document.hidden)timer=setTimeout(check,1250);
    }
    on('playing',arm);on('play',arm);on('seeked',arm);on('pause',stop);
    document.addEventListener('visibilitychange',arm,{signal});
  }
  signal.addEventListener('abort',()=>{stopPreview(session);retire(session.lease)});
  on('pause',()=>{if(!session.busy&&!player.error)session.autoPlay=false});
  on('playing',()=>{if(session.preview)session.previewStarted=true;session.autoPlay=true;session.startTime=0});
  return url;
}
function owns(s){
  return active===s && s.current()===s.track && s.player.src===s.source;
}
export function stopConversion(){active?.abort.abort();active=null}
export async function selectStream(track,kind,id){
  if(!active||active.track!==track||active.busy)return false;
  active[kind]=id;active.level=0;
  return recoverPlayback(track,'select');
}
function stopPreview(s){
  if(s.preview)URL.revokeObjectURL(s.preview);
  s.preview=null;
}
// Read only the current conversion's output. The complete local MP4 replaces
// this bounded MediaSource buffer for ordinary seeking once conversion ends.
async function preview(s,ticket,mime,duration,resume){
  const src=new MediaSource();
  const url=URL.createObjectURL(src);
  if(!owns(s)||s.job!==ticket){URL.revokeObjectURL(url);return}
  s.preview=url;s.source=url;s.player.src=url;
  const alive=()=>owns(s)&&s.job===ticket&&s.preview===url;
  try{
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(reject,5000);
      src.addEventListener('sourceopen',()=>{clearTimeout(timer);resolve()},{once:true});
    });
    if(!alive())return;
    const buffer=src.addSourceBuffer(mime);src.duration=duration;
    let offset=0,started=false;
    while(alive()&&src.readyState==='open'){
      const time=s.player.currentTime;
      if(buffer.updating||buffer.buffered.length&&buffer.buffered.end(buffer.buffered.length-1)>time+25){
        await new Promise(done=>setTimeout(done,160));continue;
      }
      if(time>25&&buffer.buffered.length&&buffer.buffered.start(0)<time-20){
        buffer.remove(0,time-12);continue;
      }
      const chunk=await invoke('player_chunk',{job:ticket,offset});
      if(!alive())return;
      if(!chunk.byteLength){await new Promise(done=>setTimeout(done,160));continue}
      buffer.appendBuffer(chunk);offset+=chunk.byteLength;
      if(!started&&resume){started=true;void s.player.play().catch(error => report('playback.resume', error))}
      await new Promise(done=>setTimeout(done,25));
    }
  }catch{/* Fall back to the final file if the WebView cannot append fragments. */}
}
export async function recoverPlayback(track,reason='error'){
  const s=active;
  if(!s||!track?.fullPath||s.track!==track||!owns(s))return false;
  if(s.busy)return true;
  if(s.level>=2)return false;
  const {player,notify}=s;
  let pos=player.currentTime||s.startTime||0;
  let resume=!player.paused||(reason==='error'&&s.autoPlay);
  const mode=track.kind!=='video'?'audio':s.level?'encode':reason==='sound'?'sound':'convert';
  s.level=mode==='encode'||mode==='audio'?2:1;
  s.busy=true;
  player.pause();
  const ticket=s.job=crypto.randomUUID();
  const cancel=()=>{
    // A switch may race registration on the blocking worker.
    const stop=()=>void invoke('player_cancel',{job:ticket}).catch(error => report('conversion.cancel', error));
    stop();setTimeout(()=>{if(s.job===ticket)stop()},250);
  };
  s.abort.signal.addEventListener('abort',cancel,{once:true});
  notify(msg('جارٍ تجهيز الملف للتشغيل…','Preparing compatible playback…'));
  try{
    let mime='',duration=0;
    if(!pos&&track.kind==='video'&&window.__TAURI_INTERNALS__&&window.MediaSource){
      try{
        const meta=JSON.parse(await native(track.fullPath,'info'));
        duration=Number(meta.format?.duration);
        const type='video/mp4; codecs="avc1.4D4028'+(meta.streams.some(v=>v.codec_type==='audio')?', mp4a.40.2':'')+'"';
        if(Number.isFinite(duration)&&duration>45&&MediaSource.isTypeSupported(type))mime=type;
      }catch{/* Unknown duration: use the complete file. */}
    }
    if(!owns(s))return true;
    const conversion=native(track.fullPath,mode,{job:ticket,audio:s.audio??null,video:s.video??null,stream:Boolean(mime)});
    if(mime)void preview(s,ticket,mime,duration,resume);
    const url=await conversion;
    if(!owns(s)){retire(ticket);return true}
    if(s.preview){
      pos=player.currentTime||pos;
      if(s.previewStarted&&!player.error)resume=!player.paused;
    }
    retire(s.lease);s.lease=ticket;
    s.firstFrame=false;s.verifiedAudio=false;s.busy=false;s.source=url;
    player.src=url;stopPreview(s);
    if(pos>0)player.addEventListener('loadedmetadata',()=>{
      if(owns(s))player.currentTime=Number.isFinite(player.duration)?Math.min(pos,Math.max(0,player.duration-.25)):pos;
    },{once:true,signal:s.abort.signal});
    player.load();
    if(resume)await player.play().catch(()=>notify(msg('اضغط تشغيل للمتابعة.','Press Play to continue.')));
    return true;
  }catch(err){
    if(!owns(s))return true;
    s.busy=false;
    if(s.preview){stopPreview(s);s.source=s.original;player.src=s.original;s.level=2}
    if(/NO_VIDEO|NO_AUDIO/.test(String(err))){
      s.firstFrame=true;s.verifiedAudio=true;
      if(String(err).includes('NO_VIDEO'))notify(msg('الملف يحتوي على صوت فقط','No video stream in this file'));
      if(resume&&!player.error)await player.play().catch(error => report('playback.resume', error));
      return !player.error;
    }
    notify(String(err).includes('BUSY')?msg('يجري تحويل ملفين. أعد المحاولة بعد انتهاء أحدهما.','Two conversions are running. Retry when one finishes.'):msg('تعذّر تجهيز الملف. تحقّق من مساحة القرص وأعد فتحه.','Cannot prepare this file. Check disk space and reopen it.'));
    return false;
  }finally{
    s.abort.signal.removeEventListener('abort',cancel);s.job=null;
  }
}
