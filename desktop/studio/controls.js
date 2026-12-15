// Keep a single toolbar with the original listeners when switching surfaces.
const $=id=>document.getElementById(id);
export function controls({api,button,tr}){
  const root=document.documentElement;
  const dock=document.querySelector('.transport-dock');
  const hud=$('fsBottomHud'),frame=$('videoFrame'),tools=$('videoToolbar');
  const mini=document.querySelector('.mini-hud-bottom');
  const video=$('mediaEngine');
  const lyrics=button(hud.querySelector('.fs-hud-right'),'♫',()=>$('lyricsToggleBtn').click(),'video-tool-btn studioHidden');
  lyrics.id='fsLyricsBtn';
  const expand=button(mini.querySelector('.mini-hud-transport'),'•••',()=>{
    expand.setAttribute('aria-expanded',String(expand.getAttribute('aria-expanded')!=='true'));
  },'mini-hud-btn miniTools');
  const caption=()=>{expand.title=tr('أدوات الفيديو','Video tools');expand.setAttribute('aria-label',expand.title)};
  caption();new MutationObserver(caption).observe(root,{attributes:true,attributeFilter:['lang']});
  function move(){
    const full=!!(document.fullscreenElement||document.webkitFullscreenElement||api.state.electronFsFallback);
    const small=root.classList.contains('is-mini-player');
    const target=full?hud:small?mini:dock;
    if(tools.parentElement!==target){
      target.prepend(tools);
      expand.setAttribute('aria-expanded','false');
    }
    if(full)frame.dispatchEvent(new Event('mousemove'));
  }
  document.addEventListener('aaz-fullscreen-state',move);
  new MutationObserver(move).observe(root,{attributes:true,attributeFilter:['class']});
  new MutationObserver(move).observe(frame,{attributes:true,attributeFilter:['hidden']});
  move();
  const clear=()=>root.style.setProperty('--dock-clearance',Math.ceil(dock.getBoundingClientRect().height+6)+'px');
  new ResizeObserver(clear).observe(dock);clear();
  // Apply rotation independently of the viewport transform used by pan and zoom.
  let angle=0;
  const rotate=$('rotateVideoBtn');
  rotate.hidden=false;
  function fit(){
    video.style.rotate=angle+'deg';
    const w=video.clientWidth,h=video.clientHeight;
    video.style.scale=angle%180&&w&&h?String(Math.min(w/h,h/w)):'1';
  }
  function reset(){angle=0;fit()}
  rotate.addEventListener('click',e=>{e.stopPropagation();if(e.detail<2){angle=(angle+90)%360;fit()}});
  rotate.addEventListener('dblclick',e=>{e.stopPropagation();reset()});
  video.addEventListener('loadedmetadata',reset);
  document.querySelectorAll('[data-cmd="reset-video-transform"]').forEach(b=>b.addEventListener('click',reset));
  new ResizeObserver(fit).observe(video);
}
