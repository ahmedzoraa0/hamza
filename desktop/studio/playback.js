// One playback owner per tab. Discard results from older loads, including A -> B -> A.
const cache=new WeakMap();
let active;
function native(path,action){
  return (window.__TAURI__||window.parent.__TAURI__).core.invoke('studio_media',{path,action});
}
const msg=(ar,en)=>document.documentElement.lang==='ar'?ar:en;
export function beginPlayback(track,player,source,autoPlay,startTime,current,notify){
  active?.abort.abort();
  const abort=new AbortController(),signal=abort.signal;
  const url=cache.get(track)||source;
  const session=active={track,player,current,notify,abort,autoPlay,startTime,source:url,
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
      }).catch(()=>{});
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
  on('playing',()=>{session.autoPlay=true;session.startTime=0});
  return url;
}
function owns(s){
  return active===s && s.current()===s.track && s.player.src===s.source;
}
export async function recoverPlayback(track,reason='error'){
  const s=active;
  if(!s||!track?.fullPath||s.track!==track||!owns(s))return false;
  if(s.busy)return true;
  if(s.level>=2)return false;
  const {player,notify}=s;
  const pos=player.currentTime||s.startTime||0;
  const resume=!player.paused||(reason==='error'&&s.autoPlay);
  const mode=track.kind!=='video'?'audio':s.level?'encode':reason==='sound'?'sound':'convert';
  s.level=mode==='encode'||mode==='audio'?2:1;
  s.busy=true;
  player.pause();
  notify(msg('جاري تجهيز التشغيل المتوافق…','Preparing compatible playback…'));
  try{
    const url=await native(track.fullPath,mode);
    if(!owns(s))return true;
    cache.set(track,url);
    s.firstFrame=false;s.verifiedAudio=false;s.busy=false;s.source=url;
    player.src=url;
    if(pos>0)player.addEventListener('loadedmetadata',()=>{
      if(owns(s))player.currentTime=Number.isFinite(player.duration)?Math.min(pos,Math.max(0,player.duration-.25)):pos;
    },{once:true,signal:s.abort.signal});
    player.load();
    if(resume)await player.play().catch(()=>{});
    return true;
  }catch(err){
    if(!owns(s))return true;
    s.busy=false;
    if(/NO_VIDEO|NO_AUDIO/.test(String(err))){
      s.firstFrame=true;s.verifiedAudio=true;
      if(String(err).includes('NO_VIDEO'))notify(msg('الملف يحتوي على صوت فقط','No video stream in this file'));
      if(resume&&!player.error)await player.play().catch(()=>{});
      return !player.error;
    }
    notify(msg('تعذّر تجهيز الملف للتشغيل. جرّب فتحه مرة أخرى.','Cannot prepare this file for playback. Try reopening it.'));
    return false;
  }
}
