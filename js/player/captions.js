// Use CSS pixels in the visible picture, independent of source resolution
// and device DPI. Never write scaled values back into the style preferences.
export function picture(w,h,vw,vh,fit,quarterTurn=false){
  if(!vw||!vh||!w||!h)return {width:w,height:h};
  const contain=Math.min(w/vw,h/vh);
  const ratio=fit==='cover'?Math.max(w/vw,h/vh):fit==='none'?1:
    fit==='scale-down'?Math.min(1,contain):contain;
  const x=fit==='fill'?w:Math.min(w,vw*ratio);
  const y=fit==='fill'?h:Math.min(h,vh*ratio);
  const k=Math.min(w/h,h/w);
  return quarterTurn?{width:y*k,height:x*k}:{width:x,height:y};
}
export function metrics(s,width,height){
  const factor=Math.max(12/s.fontSize,Math.min(height/720,width/405));
  const px=n=>Number((n*factor).toFixed(3))+'px';
  return {
    '--sub-size':px(s.fontSize),'--sub-border-w':px(s.borderWidth),
    '--sub-radius':px(s.borderRadius),'--sub-outline-w':px(s.outlineWidth),
    '--sub-gap':px(6),
    '--sub-shadow':s.shadowBlur>0?'0 '+px(2)+' '+px(s.shadowBlur)+' rgba(0,0,0,.92)':'none'
  };
}
export function styleCaptions(el,s,rgba){
  const v=el.media,frame=el.videoFrame,overlay=el.subtitleOverlay;
  if (!frame || !v || !overlay) return;
  const w=frame.clientWidth,h=frame.clientHeight;
  const {width,height}=picture(v.clientWidth||w,v.clientHeight||h,v.videoWidth,v.videoHeight,
    getComputedStyle(v).objectFit,!!(parseFloat(v.style.rotate)%180));
  const hud=document.getElementById('fsBottomHud');
  const clearance=hud?.offsetHeight&&!frame.classList.contains('is-fs-idle')?
    Math.max(0,frame.getBoundingClientRect().bottom-hud.getBoundingClientRect().top+8):0;
  const bottom=Math.max(clearance,(h-height)/2+height*s.bottomOffset/100);
  const common={
    '--sub-font':'"'+s.fontFamily+'", Cairo, "Segoe UI", sans-serif',
    '--sub-weight':String(s.fontWeight),'--sub-italic':s.italic?'italic':'normal',
    '--sub-color':s.textColor,'--sub-bg':rgba(s.bgColor,s.bgOpacity),
    '--sub-border-color':s.borderColor,'--sub-outline-color':s.outlineColor
  };
  const preview=el.subPreviewBox;
  for(const [target,sizes] of [[overlay,metrics(s,width,height)],[preview,metrics(s,1280,420)]]){
    if (!target) continue;
    for(const [name,value] of Object.entries({...common,...sizes}))target.style.setProperty(name,value);
  }
  overlay.style.setProperty('--sub-bottom',bottom+'px');
  overlay.style.setProperty('--sub-width',Math.max(0,width*.94)+'px');
  if (!preview?.parentElement) return;
  preview.classList.add('subtitle-cue-box');
  const stage=preview.parentElement;
  if(stage.clientHeight){
    const spare=Math.max(0,stage.clientHeight-12-preview.offsetHeight);
    preview.style.bottom=Math.round(spare*s.bottomOffset/100)+'px';
  }
  el.subFontSizeRange.setAttribute('aria-valuetext',s.fontSize+' / 720p');
}
export function watchCaptions(el,apply){
  let pending;
  const schedule=()=>{
    if(!pending)pending=requestAnimationFrame(()=>{pending=null;apply()});
  };
  const observer=new ResizeObserver(schedule);
  for(const target of [el.videoFrame,el.media,el.subPreviewBox,document.getElementById('fsBottomHud')]){
    if(target)observer.observe(target);
  }
  const changes=new MutationObserver(schedule);
  for(const target of [el.media,el.videoFrame]){
    changes.observe(target,{attributes:true,attributeFilter:['style','class']});
  }
  for(const name of ['resize','loadedmetadata','emptied'])el.media.addEventListener(name,schedule);
  for(const name of ['fullscreenchange','hamza-fullscreen-state'])document.addEventListener(name,schedule);
}
