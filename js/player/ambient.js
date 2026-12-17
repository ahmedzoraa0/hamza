// A small, softly blended backdrop. Nothing is painted onto the video or read back to JS.
export function videoEdges({api,button,node,tr,read,write}){
  const frame=document.getElementById('videoFrame');
  const video=document.getElementById('mediaEngine');
  const stage=document.getElementById('videoViewportStage');
  if (!frame || !video || !stage) return;
  const root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const background=node('canvas',null);
  background.id='videoEdges';background.hidden=true;
  background.setAttribute('aria-hidden','true');
  stage.before(background);
  const source=document.createElement('canvas');
  const width=24,height=14;
  source.width=background.width=width;source.height=background.height=height;
  const sample=source.getContext('2d',{alpha:false});
  const ink=background.getContext('2d',{alpha:false});
  let enabled=read('videoEdges',true)!==false,timer=0,painted=false,blocked=false;
  const menu=document.querySelector('#menuBar [data-i18n=menuVideo]')?.nextElementSibling;
  if (!sample || !ink || !menu?.querySelector('[data-cmd="toggle-fullscreen"]')) { background.remove(); return; }
  const entry=button(null,'',()=>{
    enabled=!enabled;write('videoEdges',enabled);api.closeAllMenus();sync();
  },'menu-action');
  entry.dataset.playerUi='Ambient video edges';
  entry.setAttribute('role','menuitemcheckbox');
  menu.querySelector('[data-cmd="toggle-fullscreen"]').after(entry);
  function stop(clear=false){
    clearTimeout(timer);timer=0;
    if(clear){painted=false;background.hidden=true}
  }
  function needed(){
    if(!enabled||blocked||!sample||!ink||document.hidden||frame.hidden||!video.videoWidth||!video.videoHeight||video.readyState<2)return false;
    const fw=frame.clientWidth,fh=frame.clientHeight;
    if(!fw||!fh)return false;
    const orientation=parseInt(video.style.rotate)||0;
    if(orientation%180!==0)return true;
    const bounds=stage.getBoundingClientRect();
    if(bounds.width<fw-2||bounds.height<fh-2)return true;
    if(video.style.objectFit!=='contain'&&video.style.objectFit)return false;
    const scale=Math.min(bounds.width/video.videoWidth,bounds.height/video.videoHeight);
    return video.videoWidth*scale<fw-2||video.videoHeight*scale<fh-2;
  }
  function paint(){
    stop();
    if(!needed()){stop(true);return}
    try{
      const angle=parseInt(video.style.rotate)||0;
      sample.setTransform(1,0,0,1,width/2,height/2);
      sample.rotate(angle*Math.PI/180);
      const [w,h]=angle%180?[height,width]:[width,height];
      sample.drawImage(video,-w/2,-h/2,w,h);
      ink.globalAlpha=painted ? 0.30 : 1;
      ink.filter='blur(1.65px)';
      ink.drawImage(source,-2,-2,width+4,height+4);
      background.hidden=false;painted=true;
    }catch{blocked=true;stop(true);return}
    if(!video.paused&&!video.ended&&!reduced.matches&&!root.classList.contains('quiet')){
      timer=setTimeout(paint,200);
    }
  }
  function sync(){
    entry.title=entry.textContent=tr('إضاءة حواف الفيديو','Ambient video edges');
    entry.setAttribute('aria-checked',String(enabled));
    entry.classList.toggle('is-checked',enabled);
    paint();
  }
  function clear(){blocked=false;stop(true)}
  for(const event of ['loadeddata','playing','seeked','resize','pause','ended'])video.addEventListener(event,paint);
  for(const event of ['loadstart','emptied','error'])video.addEventListener(event,clear);
  document.addEventListener('visibilitychange',paint);
  document.addEventListener('hamza-fullscreen-state',paint);
  window.addEventListener('storage',e=>{if(e.key==='playerUI.videoEdges'){enabled=read('videoEdges',true)!==false;sync()}});
  window.addEventListener('pagehide',clear);
  reduced.addEventListener('change',paint);
  const resize=new ResizeObserver(paint);
  for(const el of [stage,frame])resize.observe(el);
  const viewChange=new MutationObserver(paint);
  viewChange.observe(frame,{attributes:true,attributeFilter:['hidden']});
  viewChange.observe(video,{attributes:true,attributeFilter:['style']});
  viewChange.observe(stage,{attributes:true,attributeFilter:['style']});
  viewChange.observe(root,{attributes:true,attributeFilter:['class']});
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['lang']});
  sync();
}
