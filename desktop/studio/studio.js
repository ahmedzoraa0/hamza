import {worlds} from './worlds.js';
const $=id=>document.getElementById(id);
const q=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const root=document.documentElement;
const tr=(ar,en)=>root.lang==='ar'?ar:en;
const invoke=(cmd,args)=>window.__TAURI__.core.invoke(cmd,args);
const media=(path,action)=>invoke('studio_media',{path,action});
function node(tag,parent,text,cls=''){
  const el=document.createElement(tag);
  el.className=cls;
  if(text!=null)el.textContent=text;
  parent?.append(el);
  return el;
}
function button(parent,label,action,cls='studioBtn'){
  const b=node('button',parent,label,cls);
  b.type='button';
  b.onclick=action;
  b.title=label;
  return b;
}
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem('studio.'+key))??fallback}catch{return fallback}
}
function write(key,value){localStorage.setItem('studio.'+key,JSON.stringify(value))}
export function shell(active){
  const hide=()=>invoke('studio_hide');
  const b=button(null,'⇲',hide,'win-ctrl-btn');
  b.title='إخفاء بجوار الساعة · Minimize to tray';
  b.setAttribute('aria-label',b.title);
  $('winMinBtn').before(b);
  $('winCloseBtn').addEventListener('click',e=>{
    if(read('tray',false)){e.stopImmediatePropagation();hide()}
  },true);
  window.__TAURI__?.event.listen('studio-transport',({payload})=>{
    active()?.document.getElementById(({toggle:'playPauseBtn',previous:'prevBtn',next:'nextBtn'})[payload])?.click()
  });
  paint();
}
export async function restoreChoices(bridge,paths){
  const entries=[];
  for(let i=0;i<paths.length;i+=900){
    const result=await bridge.inspectPaths(paths.slice(i,i+900));
    entries.push(...(result?.entries||[]));
  }
  if(entries.length<paths.length && confirm(tr('بعض الملفات غير متاحة. تختار مجلدها لإعادة الربط؟','Some files are unavailable. Locate their folder?'))){
    const folder=await bridge.selectFolder();
    if(folder)return restoreOnce(bridge,paths);
  }
  return {entries};
}
async function restoreOnce(bridge,paths){
  const entries=[];
  for(let i=0;i<paths.length;i+=900)entries.push(...((await bridge.inspectPaths(paths.slice(i,i+900)))?.entries||[]));
  return {entries};
}
const attempts=new WeakSet();
export async function convert(track,player,current,notify){
  if(attempts.has(track))return false;
  attempts.add(track);
  const pos=player.currentTime||0;
  notify(tr('جاري تجهيز نسخة متوافقة…','Preparing compatible playback…'));
  try{
    const url=await media(track.fullPath,'convert');
    if(current()!==track)return true;
    track.fileUrl=url;
    player.src=url;
    player.currentTime=pos;
    await player.play();
    return true;
  }catch{attempts.delete(track);return false}
}
function paint(){
  function apply(){
    const w=worlds.find(w=>w.id===root.dataset.skin)||worlds[0];
    root.style.setProperty('--tone',w.color);
    root.style.setProperty('--round',['minecraft','retro95','roblox'].includes(w.id)?'3px':w.id==='lego'?'10px':'22px');
    const art=$('ornament');
    if(art)art.innerHTML='<svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">'+Array.from({length:32},(_,i)=>'<path transform="translate('+((i%8)*86-25)+' '+(Math.floor(i/8)*122-23)+') scale(.85)" d="'+w.path+'"/>').join('')+'</svg>';
  }
  apply();
  new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:['data-skin']});
}
export function studio(api){
  const {state,getCurrentTrack:current,showInfo,applySkin}=api;
  const player=$('mediaEngine'),stage=$('audioStage'),hero=q('.audio-hero-inner');
  const art=node('div',stage);art.id='ornament';
  paint();
  const cover=node('img',null);cover.id='studioCover';cover.alt='';
  hero.prepend(cover);
  const dialog=node('dialog',document.body);dialog.id='studioDialog';
  function open(title){
    dialog.replaceChildren();
    const bar=node('header',dialog);
    node('strong',bar,title);
    button(bar,'×',()=>dialog.close());
    if(!dialog.open)dialog.showModal();
    const body=node('div',dialog,null,'studioBody');
    return body;
  }
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  function action(parent,label,fn){return button(parent,label,()=>{dialog.close();fn()})}
  const options=read('layout',{});
  const groups={
    Main:['shuffleBtn','abLoopBtn','prevBtn','skipBackBtn','playPauseBtn','skipForwardBtn','nextBtn','repeatBtn','lyricsToggleBtn','speedCycleBtn','eqToggleBtn','addBookmarkBtn','audioOutputBtn','dockFullscreenBtn'],
    Mini:['miniPrevBtn','miniPlayBtn','miniNextBtn','miniMuteBtn','miniPinBtn','miniSizeBtn'],
    Fullscreen:['fsPlayBtn','fsPrevFrameBtn','fsNextFrameBtn','fsTimeLabel','fsTitleLabel','fsSnapshotBtn']
  };
  const presets={
    Essential:'prev playPause next dockFullscreen',
    Standard:'prev skipBack playPause skipForward next lyricsToggle dockFullscreen',
    Professional:groups.Main.map(id=>id.slice(0,-3)).join(' '),
    Cinema:'prev skipBack playPause skipForward next speedCycle dockFullscreen',
    Music:'shuffle prev playPause next repeat lyricsToggle eqToggle',
    Study:'abLoop skipBack playPause skipForward addBookmark speedCycle lyricsToggle dockFullscreen'
  };
  const label=id=>$(id)?.getAttribute('aria-label')||$(id)?.title||id.replace(/Btn$/,'').replace(/[A-Z]/g,c=>' '+c);
  let page='Main';
  const essential=['playPauseBtn','miniPlayBtn','fsPlayBtn'];
  function preset(name){options.Main=presets[name].split(' ').map(x=>x+'Btn');options.preset=name}
  if(!options.Main)preset('Standard');
  function refresh(){
    for(const [key,ids] of Object.entries(groups)){
      const order=options[key]||ids;
      for(const id of ids){
        const item=$(id);
        if(!item)continue;
        item.classList.toggle('studioHidden',!order.includes(id)&&!essential.includes(id));
        item.style.order=order.indexOf(id);
      }
    }
    for(const key of ['mode','density','side','lyrics','mini'])root.dataset[key]=options[key]||({mode:'art',lyrics:'side'})[key]||'';
    for(const key of ['size','gap','type','glow','opacity'])root.style.setProperty('--studio-'+key,options[key]||'');
    root.classList.toggle('quiet',!!options.quiet);
    root.classList.toggle('adaptive',!!options.adaptive);
    root.classList.toggle('focusMode',!!options.focus);
    root.classList.toggle('cinemaMode',!!options.cinema);
    root.style.setProperty('--font-ar',options.font||'ibm-plex-sans-arabic,Segoe UI');
    write('layout',options);
  }
  const modes=node('div',stage,null,'studioModes');
  function display(mode){
    if(mode==='lyrics'){if($('lyricsPanel').hidden)$('lyricsToggleBtn').click();return}
    options.mode=mode;refresh();
  }
  function setLyrics(value){options.lyrics=value;refresh();display('lyrics')}
  function modesUI(){
    modes.replaceChildren();
    for(const [key,ar,en] of [['art','الغلاف','Artwork'],['viz','الموجات','Visualizer'],['ambient','المشهد','Ambient'],['lyrics','الكلمات','Lyrics']])
      button(modes,tr(ar,en),()=>display(key)).dataset.choice=key;
    button(modes,'ⓘ',details);
  }
  modesUI();
  new MutationObserver(modesUI).observe(root,{attributes:true,attributeFilter:['lang']});
  const lyricsModes=node('div',null,null,'studioRow');
  $('lyricsContent').before(lyricsModes);
  for(const [key,ar,en] of [['side','جانبي','Side'],['full','كامل','Full'],['float','عائم','Float']])
    button(lyricsModes,tr(ar,en),()=>setLyrics(key));
  function customize(){
    const box=open(tr('تخصيص الواجهة','Customize Interface'));
    const row=node('div',box,null,'studioRow');
    for(const name in presets)button(row,name,()=>{preset(name);page='Main';refresh();customize()}).classList.toggle('chosen',options.preset===name);
    const tabs=node('div',box,null,'studioRow');
    for(const key in groups)button(tabs,key,()=>{page=key;customize()}).classList.toggle('chosen',page===key);
    const list=node('div',box,null,'studioRow');
    const selected=options[page]||[...groups[page]];
    function saveOrder(order){options[page]=order;options.preset='Custom';refresh();customize()}
    for(const id of new Set([...selected,...groups[page]])){
      const b=button(list,label(id),()=>{
        if(!essential.includes(id))saveOrder(selected.includes(id)?selected.filter(x=>x!==id):[...selected,id])
      });
      b.classList.toggle('chosen',selected.includes(id));
      b.draggable=true;
      b.ondragstart=e=>e.dataTransfer.setData('text/plain',id);
      b.ondragover=e=>e.preventDefault();
      b.ondrop=e=>{
        e.preventDefault();
        const moved=e.dataTransfer.getData('text/plain');
        if(!groups[page].includes(moved)||moved===id)return;
        const order=selected.filter(x=>x!==moved);
        order.splice(order.includes(id)?order.indexOf(id):order.length,0,moved);saveOrder(order)
      };
    }
    function select(key,title,values){
      const line=node('label',box,title);
      const input=node('select',line);
      for(const v of values)input.add(new Option(v,v));
      input.value=options[key]||values[0];
      input.onchange=()=>{options[key]=input.value;refresh()};
    }
    select('density',tr('القائمة','Queue'),['comfortable','compact','detailed']);
    select('mini',tr('المصغر','Mini'),['standard','slim','large']);
    select('side',tr('مكان القائمة','Sidebar'),['default','left','right']);
    select('font',tr('الخط','Type'),['ibm-plex-sans-arabic','alexandria','readex-pro','noto-naskh-arabic']);
    for(const [key,title,min,max,base,unit] of [['size','Icons',14,26,18,'px'],['gap','Spacing',2,16,6,'px'],['type','Title',16,40,28,'px'],['glow','Light',0,100,35,'%'],['opacity','Scene',0,100,18,'%']]){
      const input=node('input',node('label',box,title));
      Object.assign(input,{type:'range',min,max,value:parseInt(options[key]??base)});
      input.oninput=()=>{options[key]=input.value+unit;refresh()};
    }
    for(const [key,title] of [['adaptive',tr('ألوان الغلاف','Dynamic colors')],['quiet',tr('تقليل الحركة','Reduce motion')],['tray',tr('الإغلاق إلى جوار الساعة','Close to tray')]]){
      const input=node('input',node('label',box,title));input.type='checkbox';
      input.checked=key==='tray'?read('tray',false):!!options[key];
      input.onchange=()=>{options[key]=input.checked;write(key,input.checked);refresh();update()};
    }
    const saved=read('profiles',[]);
    const profiles=node('div',box,null,'studioRow');
    const name=node('input',profiles);name.placeholder=tr('اسم التصميم','Layout name');
    button(profiles,tr('حفظ','Save'),()=>{if(name.value.trim()){write('profiles',[...saved,{name:name.value,layout:options}]);customize()}});
    function reset(value){for(const k in options)delete options[k];Object.assign(options,value);if(!options.Main)preset('Standard');refresh();customize()}
    button(profiles,tr('استعادة الافتراضي','Reset'),()=>reset({}));
    for(const p of saved)button(profiles,p.name,()=>reset(p.layout));
  }
  async function details(){
    const t=current();if(!t)return;
    const box=open(t.displayName);
    function line(key,value){
      if(value==null||value==='')return;
      const row=node('label',box,key);node('span',row,String(value));
    }
    for(const key of ['title','artist','album','year','genre','trackNumber','duration','bitrate','sampleRate','name','ext','size','fullPath'])line(key,t[key]);
    if(t.mtimeMs)line('Modified',new Date(t.mtimeMs).toLocaleString());
    if(!t.fullPath)return;
    button(box,tr('نسخ المسار','Copy path'),()=>navigator.clipboard.writeText(t.fullPath));
    button(box,tr('موقع الملف','Show in Explorer'),()=>media(t.fullPath,'reveal'));
    try{
      const info=JSON.parse(await media(t.fullPath,'info'));
      for(const data of [info.format,...info.streams,...(info.chapters||[])]){
        const block=node('details',box);node('summary',block,data.codec_type||data.format_long_name||'Chapter');
        node('pre',block,JSON.stringify(data,null,2));
      }
    }catch{node('small',box,tr('البيانات الإضافية غير متاحة','Extra metadata unavailable'))}
  }
  function toggle(key){options[key]=!options[key];refresh()}
  function themes(){
    const box=open(tr('عوالم همزة','Theme studio'));
    const grid=node('div',box,null,'studioGrid');
    const original=state.skin;
    for(const w of worlds){
      const b=action(grid,tr(w.nameAr,w.nameEn),()=>applySkin(w.id));
      b.style.color=w.color;
      const badge=node('span',null);
      badge.innerHTML='<svg viewBox="0 0 100 100"><path d="'+w.path+'"/></svg>';
      b.prepend(badge);
      b.onmouseenter=()=>root.dataset.skin=w.id;
      b.onmouseleave=()=>root.dataset.skin=state.skin||original;
    }
    dialog.addEventListener('close',()=>{root.dataset.skin=state.skin||original},{once:true});
  }
  for(const id of ['openThemesQuickBtn','setOpenThemesBtn']){
    $(id)?.addEventListener('click',e=>{e.stopImmediatePropagation();themes()},true)
  }
  const commands=()=>[
    ['تخصيص الواجهة · Customize Interface',customize],
    ['السمات · Themes',themes],['تفاصيل · File info',details],
    ['تركيز · Focus',()=>toggle('focus')],['سينما · Cinema',()=>toggle('cinema')],
    ['كلمات · Lyrics',()=>display('lyrics')],['تجهيز نسخة متوافقة · Compatible playback',()=>{const t=current();if(t?.fullPath)convert(t,player,current,showInfo)}],
    ...groups.Main.map(id=>[label(id),()=>$(id).click()]),
    ...all('#menuBar [data-cmd]').map(b=>[b.innerText||b.textContent,()=>b.click()]),
    ...worlds.map(w=>[w.nameAr+' · '+w.nameEn,()=>applySkin(w.id)])
  ];
  function palette(){
    const box=open(tr('الأوامر','Commands'));
    const search=node('input',box);search.placeholder=tr('ابحث عن أمر أو مقطع','Search commands and tracks');
    const list=node('div',box,null,'studioList');
    function results(){
      list.replaceChildren();
      const term=search.value.trim().toLowerCase();
      const rows=commands();
      if(term)for(const t of state.allTracks)rows.push([t.displayName+' '+(t.artist||''),()=>api.loadTrackByKey(t.key,{autoPlay:true})]);
      for(const [name,fn] of rows.filter(([s])=>s.toLowerCase().includes(term)).slice(0,60))action(list,name,fn);
    }
    search.oninput=results;
    search.onkeydown=e=>{if(e.key==='Enter')list.firstChild?.click()};
    results();search.focus();
  }
  const view=q('[data-i18n="menuView"]').nextElementSibling;
  for(const [name,fn] of commands().slice(0,5).reverse())view.prepend(button(null,name,fn,'menu-action'));
  const more=button(q('.dock-right'),'•••',palette);more.title='Ctrl + K';
  button(q('.topbar-right'),'⌕  Ctrl K',palette);
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey&&e.code==='KeyK'){e.preventDefault();e.stopImmediatePropagation();palette()}
    if(e.key==='Escape'&&!dialog.open&&(options.focus||options.cinema)){options.focus=options.cinema=false;refresh()}
  },true);
  const home=node('section',stage,null,'studioHome');
  function welcome(){
    home.replaceChildren();
    node('small',home,'HAMZA   /   02');
    node('h1',home,tr('أهلاً بيك في همزة','Welcome to Hamza'));
    const row=node('div',home,null,'studioRow');
    for(const id of ['openFilesBtn','openFolderBtn','tabLibraryBtn','tabSavedBtn'])button(row,$(id).textContent.trim(),()=>$(id).click());
    if(state.savedSession?.trackName)button(home,tr('كمّل الاستماع · ','Resume · ')+state.savedSession.trackName,api.handleResumeLastSession);
    for(const pl of (state.savedPlaylists||[]).slice(0,4))button(home,pl.name,()=>api.openSavedPlaylist(pl.id));
  }
  welcome();
  new MutationObserver(welcome).observe(root,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('storage',e=>{if(e.key==='aaz_media_player_state_v4'&&!current())welcome()});
  function marquee(){
    for(const el of [$('trackTitle'),...all('.track-row.is-active .track-name')]){
      el.getAnimations().forEach(a=>a.cancel());
      el.dir='auto';
      const d=el.scrollWidth-el.clientWidth;
      if(d>2&&!options.quiet&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const end=el.matches(':dir(rtl)')?d:-d;
        el.animate([{transform:'none',offset:.12},{transform:'translateX('+end+'px)',offset:.88}],{duration:Math.max(4600,d*35),iterations:Infinity,direction:'alternate',fill:'both'});
      }
    }
  }
  new ResizeObserver(marquee).observe(hero);
  new MutationObserver(marquee).observe($('playlistList'),{childList:true});
  let last;
  async function update(){
    const t=current();
    requestAnimationFrame(marquee);
    if(last===t&&cover.src)return;
    last=t;root.style.removeProperty('--artTone');
    cover.src='./brand/hamza-icon.svg';
    if(!t){welcome();return}
    if(!t.fullPath)return;
    try{
      const url=await window.aazDesktop.getEmbeddedArtwork(t.fullPath);
      if(current()!==t||!url)return;
      cover.src=url;await cover.decode();
      if(current()!==t)return;
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.drawImage(cover,0,0,1,1);
      const [r,g,b]=ctx.getImageData(0,0,1,1).data;
      root.style.setProperty('--artTone','rgb('+r+','+g+','+b+')');
    }catch{}
  }
  new MutationObserver(update).observe($('trackTitle'),{childList:true});
  player.addEventListener('loadedmetadata',update);
  const wrap=q('.scrubber-track-wrap');
  const preview=node('video',wrap,null,'studioPreview');
  preview.muted=true;preview.preload='none';preview.hidden=true;
  let hoverTimer;
  wrap.onpointermove=e=>{
    clearTimeout(hoverTimer);
    if(!player.videoWidth||!Number.isFinite(player.duration))return;
    const rect=wrap.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width;
    hoverTimer=setTimeout(()=>{
      if(preview.src!==player.currentSrc)preview.src=player.currentSrc;
      preview.currentTime=player.duration*Math.min(1,Math.max(x,0));
      preview.style.left=Math.max(0,Math.min(rect.width-160,x*rect.width-80))+'px';
      preview.hidden=false;
    },110)
  };
  wrap.onpointerleave=()=>{clearTimeout(hoverTimer);preview.hidden=true};
  player.addEventListener('emptied',()=>{preview.removeAttribute('src');preview.load();preview.hidden=true});
  stage.onpointermove=e=>{
    if(options.quiet)return;
    const rect=stage.getBoundingClientRect();
    stage.style.setProperty('--x',e.clientX-rect.left+'px');stage.style.setProperty('--y',e.clientY-rect.top+'px');
  };
  refresh();update();
}
