// Keep a single toolbar with the original listeners when switching surfaces.
const $=id=>document.getElementById(id);
// Keep the original controls and their listeners. Only the four video shortcuts
// need proxies because the native fullscreen subtree excludes the main dock.
function anchorControls(dock, hud, mini, tr) {
  const right = dock.querySelector('.dock-right');
  right.prepend($('shuffleBtn'), $('abLoopBtn'), $('repeatBtn'));
  const videoRight = hud.querySelector('.fs-hud-right');
  videoRight.prepend($('fsPrevFrameBtn'), $('fsNextFrameBtn'));
  const videoCenter = document.createElement('div');
  videoCenter.className = 'fs-transport';
  videoRight.before(videoCenter);
  const shortcuts = [
    ['prevBtn', 'السابق', 'Previous track'],
    ['skipBackBtn', 'رجوع ٥ ثوانٍ', 'Back 5 seconds'],
    ['fsPlayBtn'],
    ['skipForwardBtn', 'تقديم ٥ ثوانٍ', 'Forward 5 seconds'],
    ['nextBtn', 'التالي', 'Next track']
  ];
  const labels = [];
  for (const [id, ar, en] of shortcuts) {
    const source = $(id);
    if (id === 'fsPlayBtn') {
      videoCenter.append(source);
      continue;
    }
    const proxy = source.cloneNode(true);
    proxy.id = 'fs-' + id;
    proxy.classList.remove('playerUIHidden');
    proxy.style.removeProperty('order');
    proxy.addEventListener('click', () => source.click());
    const sync = () => { proxy.disabled = source.disabled; };
    new MutationObserver(sync).observe(source, { attributes: true, attributeFilter: ['disabled'] });
    sync();
    labels.push(() => proxy.setAttribute('aria-label', proxy.title = tr(ar, en)));
    videoCenter.append(proxy);
  }
  const translate = () => labels.forEach(update => update());
  new MutationObserver(translate).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  translate();
  for (const [tools, selector] of [[right, '.volume-group'], [videoRight, '.fs-volume-video']]) {
    const end = document.createElement('div');
    end.className = 'transport-end';
    tools.before(end);
    end.append(tools, tools.querySelector(selector));
  }
  mini.querySelector('.mini-hud-controls-row').prepend(mini.querySelector('.miniTools'));
}

export function controls({api,button,tr}){
  const root=document.documentElement;
  const dock=document.querySelector('.transport-dock');
  const hud=$('fsBottomHud'),frame=$('videoFrame'),tools=$('videoToolbar');
  const mini=document.querySelector('.mini-hud-bottom');
  const video=$('mediaEngine');
  if (!dock?.querySelector('.dock-right .volume-group') || !hud?.querySelector('.fs-hud-right .fs-volume-video') ||
      !mini?.querySelector('.mini-hud-transport') || !mini.querySelector('.mini-hud-controls-row') ||
      !frame || !tools || !video) {
    console.error('Transport layout could not be initialized');
    return;
  }
  const lyrics=button(hud.querySelector('.fs-hud-right'),'♫',()=>$('lyricsToggleBtn').click(),'video-tool-btn playerUIHidden');
  lyrics.id='fsLyricsBtn';
  const expand=button(mini.querySelector('.mini-hud-transport'),'•••',()=>{
    expand.setAttribute('aria-expanded',String(expand.getAttribute('aria-expanded')!=='true'));
  },'mini-hud-btn miniTools');
  const caption=()=>{expand.title=tr('أدوات الفيديو','Video tools');expand.setAttribute('aria-label',expand.title)};
  caption();new MutationObserver(caption).observe(root,{attributes:true,attributeFilter:['lang']});
  anchorControls(dock, hud, mini, tr);
  const home = document.createComment('Player dock');
  dock.before(home);
  function move(){
    const full=!!(document.fullscreenElement||document.webkitFullscreenElement||api.state.electronFsFallback);
    const small=root.classList.contains('is-mini-player');
    const audioFull = full && frame.hidden && !small;
    if (audioFull && dock.parentElement !== $('mediaStage')) $('mediaStage').append(dock);
    if (!audioFull && dock.previousSibling !== home) home.after(dock);
    const target=full?hud:small?mini:dock;
    if(tools.parentElement!==target){
      target.prepend(tools);
      expand.setAttribute('aria-expanded','false');
    }
    if(full)frame.dispatchEvent(new Event('mousemove'));
  }
  document.addEventListener('hamza-fullscreen-state',move);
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
