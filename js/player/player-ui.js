import { report } from './diagnostics.js';
import {ask,warn,mountWindows} from './overlays.js';
import {selectStream,stopConversion} from './playback.js';
import {symbol,feedback,accessibleNames} from './interface.js';
import {videoEdges} from './ambient.js';
import {preferences} from './preferences.js';
import {controls} from './controls.js';
import {worlds} from './worlds.js';
const $=id=>document.getElementById(id);
const q=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const root=document.documentElement;
const tr=(ar,en)=>root.lang==='ar'?ar:en;
const invoke=(cmd,args)=>(window.__TAURI__||window.parent.__TAURI__).core.invoke(cmd,args);
const media=(path,action)=>invoke('player_media',{path,action});
function node(tag,parent,text,cls=''){
  const el=document.createElement(tag);
  el.className=cls;
  if(text!=null)el.textContent=text;
  parent?.append(el);
  return el;
}
function button(parent,label,action,cls='playerUIBtn'){
  const b=node('button',parent,label,cls);
  b.type='button';
  b.onclick=action;
  if(['btn-icon playerUIClose','win-ctrl-btn','btn-icon playerUIMore'].includes(cls))symbol(b,label);
  b.title=label;
  return b;
}
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem('playerUI.'+key))??fallback}catch{return fallback}
}
function write(key,value){
  try{localStorage.setItem('playerUI.'+key,JSON.stringify(value));return true}
  catch{
    const target=q('#playerUIDialog[open] .playerUIBody')||q('#settingsModal:not([hidden]) .settings-body');
    const msg=tr('تعذّر الحفظ. حرّر مساحة ثم أعد المحاولة. التغيير مؤقت فقط.','Save failed. Free storage and retry. Changes are temporary.');
    if(target)feedback(target,msg,true);else void warn(msg);
    return false;
  }
}
export function shell(active){
  accessibleNames();
  const hide=()=>invoke('player_hide').catch(()=>void warn(tr('تعذّر التصغير بجوار الساعة. ستظل النافذة مفتوحة.','Could not minimize to tray. The window will stay open.')));
  document.addEventListener('pointerdown',()=>{
    const doc=active()?.document;
    doc?.querySelector('#playerUIDialog[open]')?.close();
    doc?.querySelector('.modal-backdrop:not([hidden]) [id^="close"]')?.click();
  },true);
  const b=button(null,'⇲',hide,'win-ctrl-btn');
  b.id='playerUITrayBtn';
  const caption=()=>b.setAttribute('aria-label',b.title=tr('تصغير بجوار الساعة','Minimize to Tray'));
  caption();new MutationObserver(caption).observe(root,{attributes:true,attributeFilter:['lang']});
  $('winMinBtn').before(b);
  $('winCloseBtn').addEventListener('click',e=>{
    if(read('tray',false)){e.stopImmediatePropagation();hide()}
  },true);
  window.__TAURI__?.event.listen('player-transport',({payload})=>{
    active()?.document.getElementById(({toggle:'playPauseBtn',previous:'prevBtn',next:'nextBtn'})[payload])?.click()
  });
  paint();
}
export async function restoreChoices(bridge,paths){
  const {entries}=await restoreOnce(bridge,paths);
  if(entries.length<paths.length && await ask(tr('بعض الملفات غير متاحة. هل تختار مجلدها لإعادة الربط؟','Some files are unavailable. Locate their folder?'))){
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
import {drawWorld} from './scenes.js';
function paint(){
  function apply(){
    const w=worlds.find(w=>w.id===root.dataset.skin)||worlds[0];
    root.style.setProperty('--tone',w.color);
    root.style.setProperty('--round',['minecraft','roblox'].includes(w.id)?'3px':w.id==='lego'?'10px':'22px');
    const art=$('ornament');
    if(art)drawWorld(art,w.id);
  }
  apply();
  new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:['data-skin']});
}
export function playerUI(api){
  accessibleNames();
  window.addEventListener('pagehide',stopConversion);
  const {state,getCurrentTrack:current,showInfo,applySkin}=api;
  const player=$('mediaEngine'),stage=$('audioStage'),hero=q('.audio-hero-inner');
  if (!player || !stage || !hero) { console.error('Missing media stage'); return; }
  const art=node('div',stage);art.id='ornament';
  paint();
  const cover=node('img',null);cover.id='playerUICover';cover.alt='';
  hero.prepend(cover);
  const dialog=node('dialog',document.body);dialog.id='playerUIDialog';
  mountWindows();
  // Let range controls handle navigation without seeking the video.
  document.addEventListener('keydown',e=>{
    if(e.target.matches?.('input[type=range]')&&/^(Arrow(Left|Right|Up|Down)|Home|End|PageUp|PageDown)$/.test(e.key))e.stopPropagation();
  },true);
  let outsidePress=false;
  function isBackdrop(e){
    if(e.target!==dialog)return false;
    const r=dialog.getBoundingClientRect();
    return e.clientX<r.left || e.clientX>=r.right || e.clientY<r.top || e.clientY>=r.bottom;
  }
  dialog.addEventListener('pointerdown',e=>{outsidePress=e.button===0&&isBackdrop(e)});
  dialog.addEventListener('pointercancel',()=>{outsidePress=false});
  dialog.addEventListener('click',e=>{
    if(outsidePress&&isBackdrop(e)){e.stopPropagation();dialog.close()}
    outsidePress=false;
  });
  function open(title){
    dialog.replaceChildren();
    const bar=node('header',dialog);
    node('strong',bar,title);
    dialog.setAttribute('aria-label',title);
    const close=button(bar,'×',()=>dialog.close(),'btn-icon playerUIClose');
    close.setAttribute('aria-label',close.title=tr('إغلاق','Close'));
    if(!dialog.open)dialog.showModal();
    const body=node('div',dialog,null,'playerUIBody');
    return body;
  }
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();dialog.close()}
  });
  function action(parent,label,fn){return button(parent,label,()=>{dialog.close();fn()})}
  const options=read('layout',{});
  if(!options.fontMigrated){
    if(options.font==='ibm-plex-sans-arabic')options.font='El Messiri';
    options.fontMigrated=true;
  }
  const groups={
    Main:['shuffleBtn','abLoopBtn','prevBtn','skipBackBtn','playPauseBtn','skipForwardBtn','nextBtn','repeatBtn','lyricsToggleBtn','speedCycleBtn','eqToggleBtn','addBookmarkBtn','audioOutputBtn','dockFullscreenBtn'],
    Mini:['miniPrevBtn','miniPlayBtn','miniNextBtn','miniMuteBtn','miniPinBtn','miniSizeBtn'],
    Video:['prevFrameBtn','nextFrameBtn','snapshotBtn','audioOnlyViewBtn','subtitleBtn','rotateVideoBtn','pipBtn','videoCastBtn'],
    Fullscreen:['fsPlayBtn','fsPrevFrameBtn','fsNextFrameBtn','fsTimeLabel','fsTitleLabel','fsSnapshotBtn','fsLyricsBtn']
  };
  const presets={
    Essential:'prev playPause next dockFullscreen',
    Standard:'prev skipBack playPause skipForward next lyricsToggle eqToggle audioOutput dockFullscreen',
    Professional:groups.Main.map(id=>id.slice(0,-3)).join(' '),
    Cinema:'prev skipBack playPause skipForward next speedCycle dockFullscreen',
    Music:'shuffle prev playPause next repeat lyricsToggle eqToggle',
    Study:'abLoop skipBack playPause skipForward addBookmark speedCycle lyricsToggle dockFullscreen'
  };

  const essential=['playPauseBtn','miniPlayBtn','fsPlayBtn'];
  function preset(name){options.Main=presets[name].split(' ').map(x=>x+'Btn');options.preset=name}
  if(!options.Main||options.preset==='Standard')preset('Standard');
  function refresh(){
    for(const [key,ids] of Object.entries(groups)){
      const order=options[key]||ids.filter(id=>id!=='fsLyricsBtn');
      for(const id of ids){
        const item=$(id);
        if(!item)continue;
        item.classList.toggle('playerUIHidden',!order.includes(id)&&!essential.includes(id));
        const slot=id==='audioOutputBtn'?item.parentElement:item;
        slot.style.order=order.indexOf(id);
      }
    }
    for(const key of ['mode','density','lyrics','mini'])root.dataset[key]=options[key]||({mode:'art',lyrics:'side'})[key]||'';
    for(const key of ['size','gap','type','glow','opacity'])root.style.setProperty('--playerUI-'+key,options[key]||'');
    root.classList.toggle('quiet',!!options.quiet);
    root.classList.toggle('adaptive',!!options.adaptive);
    root.classList.toggle('focusMode',!!options.focus);
    root.classList.toggle('cinemaMode',!!options.cinema);
    if(!['El Messiri','ibm-plex-sans-arabic','alexandria','readex-pro','noto-naskh-arabic'].includes(options.font))options.font='El Messiri';
    root.style.setProperty('--font-ar','"'+options.font+'", "Segoe UI",sans-serif');
    root.style.setProperty('--font-sans','"El Messiri","Segoe UI",sans-serif');
    root.classList.toggle('allowFsLyrics',!!options.Fullscreen?.includes('fsLyricsBtn'));
    for(const el of all('.menu-trigger'))el.parentElement.classList.toggle('playerUIHidden',el.dataset.i18n!=='menuView'&&options[el.dataset.i18n]===false);
    for(const id of ['miniPlayerBtn','pinWindowBtn','themeToggleBtn','langToggleBtn'])$(id)?.classList.toggle('playerUIHidden',options[id]===false);
    const overflow=q('.playerUIMore');
    if(overflow)overflow.hidden=groups.Main.every(id=>!$(id)?.classList.contains('playerUIHidden'));
    write('layout',options);
  }
  const modes=node('div',stage,null,'playerUIModes');
  function display(mode){
    if(mode==='lyrics'){if($('lyricsPanel').hidden)$('lyricsToggleBtn').click();return}
    options.mode=mode;refresh();if(mode==='viz')api.setVizMode('spectrum');
  }
  function setLyrics(value){options.lyrics=value;refresh();display('lyrics')}
  function modesUI(){
    modes.replaceChildren();
    for(const [key,ar,en] of [['art','الغلاف','Artwork'],['viz','الموجات','Visualizer'],['ambient','المشهد','Ambient']])
      button(modes,tr(ar,en),()=>display(key)).dataset.choice=key;
  }
  modesUI();
  new MutationObserver(modesUI).observe(root,{attributes:true,attributeFilter:['lang']});
  const lyricsModes=node('div',null,null,'playerUIRow');
  $('lyricsContent').before(lyricsModes);
  function lyricsLabels(){
    lyricsModes.replaceChildren();
    for(const [key,ar,en] of [['side','جانبي','Side'],['full','كامل','Full'],['float','عائم','Float']])
      button(lyricsModes,tr(ar,en),()=>setLyrics(key));
  }
  lyricsLabels();
  new MutationObserver(lyricsLabels).observe(root,{attributes:true,attributeFilter:['lang']});
  let prefs;
  function customize(){prefs?.customize()}
  async function details(){
    const t=current();if(!t)return;
    const box=open(t.displayName);
    function line(key,value){
      if(value==null||value==='')return;
      const ar={title:'العنوان',artist:'الفنان',album:'الألبوم',year:'السنة',genre:'التصنيف',trackNumber:'رقم المقطع',duration:'المدة',bitrate:'معدل البت',sampleRate:'معدل العينة',name:'اسم الملف',ext:'الامتداد',size:'الحجم',fullPath:'المسار',Modified:'آخر تعديل',album_artist:'فنان الألبوم',composer:'الملحن',date:'التاريخ',comment:'تعليق'};
      const row=node('label',box,tr(ar[key]||key,key));node('span',row,key==='size'? (Number(value)/1048576).toFixed(2)+' MiB':key==='duration'?Math.floor(value/60)+':'+String(Math.floor(value%60)).padStart(2,'0'):String(value));
    }
    for(const key of ['title','artist','album','year','genre','trackNumber','duration','bitrate','sampleRate','name','ext','size','fullPath'])line(key,t[key]);
    if(t.mtimeMs)line('Modified',new Date(t.mtimeMs).toLocaleString());
    if(!t.fullPath)return;
    button(box,tr('نسخ المسار','Copy path'),async()=>{try{await navigator.clipboard.writeText(t.fullPath);feedback(box,tr('نُسخ المسار','Path copied'))}catch{feedback(box,tr('تعذّر النسخ. حدّد المسار وانسخه يدوياً.','Clipboard unavailable. Select and copy the path manually.'),true)}});
    button(box,tr('موقع الملف','Show in Explorer'),async()=>{try{await media(t.fullPath,'reveal');feedback(box,tr('أُرسل الطلب إلى مستكشف الملفات','Sent to File Explorer'))}catch{feedback(box,tr('تعذّر فتح الموقع. تحقّق من اتصال محرك الأقراص وأعد فتح الملف.','Cannot open location. Reconnect the drive and reopen the file.'),true)}});
    try{
      const info=JSON.parse(await media(t.fullPath,'info'));
      if(current()!==t||!box.isConnected)return;
      const streams=info.streams||[];
      for(const [type,ar,en] of [['audio','مسار الصوت','Audio track'],['video','مسار الفيديو','Video track'],['subtitle','الترجمة المدمجة','Embedded subtitles']]){
        const tracks=streams.filter(v=>v.codec_type===type&&!v.disposition?.attached_pic);
        if(tracks.length<(type==='subtitle'?1:2))continue;
        const group=node('details',box);
        node('summary',group,tr(ar,en)+' · '+tracks.length);
        for(const [i,v] of tracks.entries()){
          const title=[i+1,v.tags?.language,v.tags?.title,v.codec_name].filter(Boolean).join(' · ');
          const choice=button(group,title,async()=>{
            if(current()!==t)return;
            choice.disabled=true;
            try{
              if(type==='subtitle'){
                const text=await invoke('player_media',{path:t.fullPath,action:'subtitle',subtitle:v.index});
                if(current()!==t||!box.isConnected)return;
                if(!text.includes('-->'))throw Error('No cues');
                api.attachSubtitleVttText(text,title);dialog.close();
              }else{
                dialog.close();
                if(!await selectStream(t,type,v.index))showInfo(tr('تعذّر تغيير المسار الآن. أعد المحاولة.','Cannot change tracks now. Retry.'));
              }
            }catch{feedback(box,tr('تعذّرت قراءة المسار. اختر ترجمة نصية أو افتح ملفاً خارجياً.','Cannot read track. Select a text track or open an external subtitle.'),true)}
            finally{choice.disabled=false}
          });
        }
      }
      const tags=info.format?.tags||{};
      for(const [key,val] of Object.entries(tags))if(!['title','artist','album'].includes(key.toLowerCase())||!t[key.toLowerCase()])line(key,val);
      for(const data of [info.format,...(info.streams||[]),...(info.chapters||[])].filter(Boolean)){
        const block=node('details',box);node('summary',block,data.codec_type||data.format_long_name||'Chapter');
        node('pre',block,JSON.stringify(data,null,2));
      }
    }catch{node('small',box,tr('البيانات الإضافية غير متاحة','Extra metadata unavailable'))}
  }
  function toggle(key){options[key]=!options[key];refresh()}
  function themes(){
    const box=open(tr('عوالم همزة','Theme gallery'));
    const modes=node('div',box,null,'playerUIRow');
    for(const [id,ar,en] of [['dark','داكن','Dark'],['light','فاتح','Light']]){
      const b=button(modes,tr(ar,en),()=>{
        api.applyTheme(id);
        for(const item of modes.children)item.setAttribute('aria-pressed',String(item===b));
      });
      b.dataset.scheme=id;b.setAttribute('aria-pressed',String(state.theme===id));
    }
    const grid=node('div',box,null,'playerUIGrid');
    const original=state.skin;
    for(const w of worlds){
      const b=action(grid,tr(w.nameAr,w.nameEn),()=>{applySkin(w.id);if(options.mode==='viz')api.setVizMode('spectrum')});
      b.dataset.world=w.id;
      b.setAttribute('aria-pressed',String(state.skin===w.id));
      b.style.setProperty('--swatch',w.color);
      const badge=node('span',null);
      badge.innerHTML='<svg viewBox="0 0 100 100"><path d="'+w.path+'"/></svg>';
      b.prepend(badge);
      b.onmouseenter=()=>root.dataset.skin=w.id;
      b.onmouseleave=()=>root.dataset.skin=state.skin||original;
    }
    dialog.addEventListener('close',()=>{root.dataset.skin=state.skin||original},{once:true});
  }
  for(const id of ['openThemesQuickBtn','setOpenThemesBtn']){
    $(id)?.addEventListener('click',e=>{e.stopImmediatePropagation();if(id==='setOpenThemesBtn')$('closeSettingsBtn').click();themes()},true)
  }
  function palette(){
    const box=open(tr('بحث','Search'));
    const input=node('input',box);input.type='search';
    input.placeholder=tr('ابحث في المقاطع والأوامر','Search tracks and commands');
    const list=node('div',box,null,'playerUIList');
    function results(){
      list.replaceChildren();
      const term=input.value.trim().toLowerCase();
      if(!term){node('small',list,tr('اكتب اسم ملف أو أمر','Type a track or command name'));return}
      let total=0;
      function section(name,rows){
        if(!rows.length)return;
        node('strong',list,name);
        for(const [title,fn] of rows){action(list,title,fn);total++}
      }
      const matches=[];
      for(const t of state.allTracks){
        if([t.displayName,t.name,t.album,t.artist].join(' ').toLowerCase().includes(term))matches.push([t.displayName,()=>api.loadTrackByKey(t.key,{autoPlay:true})]);
        if(matches.length===20)break;
      }
      section(tr('المقاطع','Tracks'),matches);
      const seen=new Set(),items=[];
      for(const b of all('#menuBar [data-cmd],#menuBar [data-player-ui]')){
        const title=(b.querySelector('.menu-action-label')||b).textContent.trim();
        if(!title||seen.has(title)||b.disabled||b.hidden||!title.toLowerCase().includes(term))continue;
        seen.add(title);items.push([title,()=>b.click()]);
      }
      section(tr('الأوامر','Commands'),items);
      if(!total)node('small',list,tr('لا توجد نتائج','No results'));
    }
    input.oninput=results;
    input.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()};
    results();input.focus();
  }
  function detach(id){
    const pane=$(id);
    if(!pane||pane.classList.contains('detached'))return;
    if(id==='lyricsPanel')display('lyrics');else if(state.sidebarHidden)api.toggleSidebar();
    const anchor=document.createComment('dock');
    pane.before(anchor);$('appShell').append(pane);pane.classList.add('detached');
    if(id==='sidebarPane')root.classList.add('looseQueue');
    const handle=node('header',null,tr('اسحب للتحريك','Drag to move'),'moveHandle');
    pane.prepend(handle);
    const dock=()=>{
      anchor.replaceWith(pane);handle.remove();pane.classList.remove('detached');
      pane.style.removeProperty('left');pane.style.removeProperty('top');
      if(id==='sidebarPane')root.classList.remove('looseQueue');
      $('lyricsCloseBtn').removeEventListener('click',dock);
    };
    button(handle,tr('إرساء','Dock'),dock);
    if(id==='lyricsPanel')$('lyricsCloseBtn').addEventListener('click',dock);
    handle.onpointerdown=e=>{
      if(e.target!==handle)return;
      const r=pane.getBoundingClientRect();
      handle.setPointerCapture(e.pointerId);
      handle.onpointermove=m=>{
        pane.style.left=Math.max(0,Math.min(innerWidth-r.width,r.left+m.clientX-e.clientX))+'px';
        pane.style.top=Math.max(0,Math.min(innerHeight-64,r.top+m.clientY-e.clientY))+'px';
      };
      handle.onlostpointercapture=()=>handle.onpointermove=null;
    };
  }
  const view=q('[data-i18n="menuView"]').nextElementSibling;
  const viewItems=[
    ['تخصيص الواجهة','Customize Interface',customize],
    ['وضع التركيز','Focus mode',()=>toggle('focus')],['وضع السينما','Cinema mode',()=>toggle('cinema')],
    ['فصل القائمة','Float queue',()=>detach('sidebarPane')],['فصل الكلمات','Float lyrics',()=>detach('lyricsPanel')]
  ];
  const extra=viewItems.map(([ar,en,fn])=>{
    const b=button(null,tr(ar,en),()=>{api.closeAllMenus();fn()},'menu-action');b.dataset.playerUi=en;return b
  });
  // Preserve the original command nodes and shortcuts. Only the core View actions
  // are shown in the dropdown. Settings and search reuse the others.
  q('.dock-right').append($('miniPlayerBtn'));
  const fileInfo=button(q('.dock-right'),'',()=>{api.closeAllMenus();details()},'btn-icon');
  fileInfo.id='playerUIFileInfo';
  fileInfo.setAttribute('aria-haspopup','dialog');
  fileInfo.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.4"/></svg>';
  const themesItem=view.querySelector('[data-cmd="open-themes"]');
  const settingsItem=view.querySelector('[data-cmd="open-settings"]');
  view.prepend(themesItem,extra[0],settingsItem,...extra.slice(1));
  view.classList.add('playerUIView');
  themesItem.dataset.appearance='themes';
  extra[0].dataset.appearance='customize';
  for(const item of view.children){
    if(!item.dataset.appearance&&item!==settingsItem)item.classList.add('settingsOnly');
  }
  q('#menuBar [data-cmd="open-themes"]').addEventListener('click',e=>{e.stopImmediatePropagation();api.closeAllMenus();themes()},true);
  const lookup=button(q('.topbar-right'),'',palette,'btn-icon playerUISearch');
  lookup.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6.7"/><path d="m15 15 6 6"/></svg>';
  const more=button(q('.dock-right'),'•••',()=>{
    const box=open(tr('أدوات التشغيل','Playback controls'));
    const list=node('div',box,null,'playerUIList');
    for(const [id,ar,en] of [
      ['shuffleBtn','تشغيل عشوائي','Shuffle'],['repeatBtn','تكرار','Repeat'],['speedCycleBtn','سرعة التشغيل','Playback speed'],
      ['abLoopBtn','تكرار جزء','A–B loop'],['eqToggleBtn','معادل الصوت','Equalizer'],['addBookmarkBtn','إضافة علامة','Add bookmark'],
      ['audioOutputBtn','مخرج الصوت','Audio output'],['dockFullscreenBtn','ملء الشاشة','Fullscreen']
    ]){
      const b=$(id);if(!b||!b.classList.contains('playerUIHidden'))continue;
      action(list,tr(ar,en),()=>b.click()).disabled=b.disabled;
    }
    if(!list.childElementCount)node('small',box,tr('كل أدوات التشغيل ظاهرة','All playback controls are on the bar'));
  },'btn-icon playerUIMore');
  function labels(){
    extra.forEach((b,i)=>{b.title=b.textContent=tr(...viewItems[i])});
    themesItem.querySelector('.menu-action-label').textContent=tr('السمات','Themes');
    fileInfo.setAttribute('aria-label',fileInfo.title=tr('تفاصيل الملف','File information'));
    fileInfo.disabled=!current();
    for(const [id,ar,en] of [
      ['subtitleBtn','الترجمة · انقر مرتين لفتح إعدادات الترجمة','Subtitles · Double-click for subtitle settings'],
      ['rotateVideoBtn','تدوير الفيديو · انقر مرتين لإعادة ضبط الدوران','Rotate video · Double-click to reset rotation']
    ]){
      const b=$(id);b.dataset.gestureHint='1';b.setAttribute('aria-label',b.title=tr(ar,en));
    }
    lookup.title=tr('بحث','Search');more.title=tr('أدوات التشغيل','Playback controls');
    for(const b of [lookup,more])b.setAttribute('aria-label',b.title);
  }
  labels();new MutationObserver(labels).observe(root,{attributes:true,attributeFilter:['lang']});
  document.addEventListener('keydown',e=>{
    if(dialog.open||q('.modal-backdrop:not([hidden])'))return;
    if(e.ctrlKey&&e.code==='KeyK'){e.preventDefault();e.stopImmediatePropagation();palette()}
    if(e.key==='Escape'&&!dialog.open&&(options.focus||options.cinema)){options.focus=options.cinema=false;refresh()}
  },true);
  const home=node('section',stage,null,'playerUIHome');
  function welcome(){
    home.replaceChildren();
    node('h1',home,'همزة');
    const row=node('div',home,null,'playerUIRow');
    for(const id of ['openFilesBtn','openFolderBtn'])button(row,$(id).textContent.trim(),()=>$(id).click());
    const recent=node('div',home,null,'playerUIRow');
    for(const h of (api.library()?.historyManager?.getEntries()||[]).filter(x=>x.fullPath).slice(0,3))
      button(recent,h.title||h.name,()=>api.reopen?.([h.fullPath],{startTime:h.lastTime||0}));
    for(const pl of (state.savedPlaylists||[]).slice(0,4))button(home,pl.name,()=>api.openSavedPlaylist(pl.id));
  }
  welcome();
  window.addEventListener('playerUI-history-reset',welcome);
  new MutationObserver(welcome).observe(root,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('storage',e=>{if(e.key==='hamza_media_player_state_v4'&&!current())welcome()});
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const watched=new Map();
  let frame=0;
  function queueMarquee(){
    if(!frame)frame=requestAnimationFrame(marquee);
  }
  const sizeObserver=new ResizeObserver(queueMarquee);
  function marquee(){
    frame=0;
    const targets=new Set([$('trackTitle'),...all('#playlistList .track-row.is-active .track-name')]);
    for(const [el,loop] of watched){
      if(targets.has(el)&&el.firstChild===loop)continue;
      sizeObserver.unobserve(el);watched.delete(el);
      if(el.isConnected&&el.firstChild===loop)el.textContent=loop.textContent;
    }
    for(const el of targets){
      let loop=watched.get(el);
      if(!loop){
        loop=node('span',null,el.textContent,'playerUITicker');
        loop.dir='auto';el.dir='auto';el.replaceChildren(loop);
        watched.set(el,loop);sizeObserver.observe(el);
      }
      const width=loop.getBoundingClientRect().width;
      const scroll=!reduce.matches&&!options.quiet&&el.clientWidth>0&&width>el.clientWidth+2;
      if(scroll){
        loop.dataset.repeat=loop.textContent;
        const distance = width + 44;
        const seconds = Math.max(distance / 90, Math.min(40, distance / 30));
        loop.style.animationDuration = seconds.toFixed(2) + 's';
        loop.title = loop.textContent;
      } else {
        delete loop.dataset.repeat;
        loop.removeAttribute('title');
      }
    }
  }
  reduce.addEventListener('change',queueMarquee);
  new MutationObserver(queueMarquee).observe($('playlistList'),{childList:true,subtree:true,attributes:true,attributeFilter:['aria-selected']});
  new MutationObserver(queueMarquee).observe(root,{attributes:true,attributeFilter:['class','dir']});
  document.fonts.ready.then(queueMarquee);
  let last;
  async function update(){
    const t=current();
    fileInfo.disabled=!t;
    queueMarquee();
    if(last===t&&cover.src)return;
    last=t;root.style.removeProperty('--artTone');
    cover.src='./brand/hamza-icon.svg';
    if(!t){welcome();return}
    if(!t.fullPath)return;
    try{
      const url=await window.hamzaDesktop.getEmbeddedArtwork(t.fullPath);
      if(current()!==t||!url)return;
      cover.src=url;await cover.decode();
      if(current()!==t)return;
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.drawImage(cover,0,0,1,1);
      const [r,g,b]=ctx.getImageData(0,0,1,1).data;
      root.style.setProperty('--artTone','rgb('+r+','+g+','+b+')');
    }catch (error) { report('cover.color', error); }
  }
  new MutationObserver(update).observe($('trackTitle'),{childList:true});
  player.addEventListener('loadedmetadata',update);
  const wrap=q('.scrubber-track-wrap');
  const preview=node('video',wrap,null,'playerUIPreview');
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
    if(options.quiet||state.themeMotionEnabled===false||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const rect=stage.getBoundingClientRect();
    stage.style.setProperty('--x',e.clientX-rect.left+'px');stage.style.setProperty('--y',e.clientY-rect.top+'px');
  };
  const rail=node('nav',null,null,'playerUIRail');
  q('.workspace').before(rail);
  const navigation=[
    ['M3 4H21M3 12H21M3 20H14','القائمة','Queue',()=>panel('queue')],
    ['M5 3H19V21L12 16L5 21Z','المحفوظات','Saved',()=>panel('saved')],
    ['M3 4V20M8 4V20M13 4V20M17 4L21 20','المكتبة','Library',()=>panel('library')],
    ['M12 2L15 9L22 9L17 14L19 21L12 17L5 21L7 14L2 9L9 9Z','المفضلة','Favorites',()=>panel('favorites')],
  ];
  const pane=$('sidebarPane');
  const drawerKeys=['queue','saved','library','favorites'];
  const activeDrawer=()=>state.sidebarHidden?'':state.playerUIFavorites?'favorites':state.sidebarTab;
  let applyingDrawer=false;
  function syncDrawer(){
    if(applyingDrawer)return;
    if(state.playerUIFavorites&&(state.sidebarHidden||state.sidebarTab!=='queue')){
      state.playerUIFavorites=false;
      api.updatePlaylistHeader();api.renderPlaylist();
    }
    const key=activeDrawer();
    pane.dataset.drawer=key;
    for(const b of rail.querySelectorAll('button')){
      if(drawerKeys.includes(b.dataset.drawer))b.setAttribute('aria-expanded',String(b.dataset.drawer===key));
    }
  }
  state.onDrawerChange=()=>{
    if(applyingDrawer)return;
    syncDrawer();
    write('drawer',activeDrawer());
  };
  function applyDrawer(key,local=false){
    if(key!==''&&!drawerKeys.includes(key))key='queue';
    applyingDrawer=true;
    try{
      if(key){
        if(local)options.focus=options.cinema=false;
        if(state.sidebarHidden)api.toggleSidebar();
        state.playerUIFavorites=key==='favorites';
        if(local&&['queue','favorites'].includes(key)){
          state.searchQuery='';$('searchInput').value='';
          if(state.playlistMode==='starred')api.setPlaylistMode('all');
        }
        api.switchSidebarTab(state.playerUIFavorites?'queue':key);
        api.updatePlaylistHeader();api.renderPlaylist();
        if(local)refresh();
      }else if(!state.sidebarHidden)api.toggleSidebar();
    }finally{
      applyingDrawer=false;
      syncDrawer();
    }
  }
  function panel(key){
    applyDrawer(key===activeDrawer()?'':key,true);
    write('drawer',activeDrawer());
  }
  // Read the latest value, even when several tabs changed it before this event.
  function restoreDrawer(){
    const key=read('drawer','queue');
    if(key!==activeDrawer())applyDrawer(key);
  }
  window.addEventListener('storage',e=>{
    if(e.key==='playerUI.drawer'||e.key===null)restoreDrawer();
  });
  if(state.playlistMode==='starred')api.setPlaylistMode('all');
  restoreDrawer();
  function drawRail(){
    rail.replaceChildren();
    for(const [path,ar,en,fn] of navigation){
      const b=button(rail,tr(ar,en),fn);
      b.dataset.drawer=drawerKeys[rail.childElementCount-1];
      if(rail.childElementCount<=4)b.setAttribute('aria-controls','sidebarPane');
      const mark=node('span',null);
      mark.innerHTML='<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
      b.prepend(mark);
    }
    syncDrawer();
  }
  drawRail();
  new MutationObserver(drawRail).observe(root,{attributes:true,attributeFilter:['lang']});
  const gridToggle=button($('libSortBtn').parentElement,'▦',()=>{
    $('libList').classList.toggle('playerUIGridView');$('libList').scrollTop=0;api.library()?.renderLibrary();
  });
  symbol(gridToggle,'▦');
  const gridLabel=()=>gridToggle.setAttribute('aria-label',gridToggle.title=tr('عرض الأغلفة','Cover grid'));
  gridLabel();new MutationObserver(gridLabel).observe(root,{attributes:true,attributeFilter:['lang']});
  const waveform=node('canvas',wrap,null,'playerUIWave');
  waveform.width=1080;waveform.height=28;
  let waveRequest;
  async function wave(){
    waveRequest?.abort();waveform.hidden=true;
    const t=current();
    if(!t||t.kind!=='audio'||!t.size||t.size>16*1024*1024||!player.duration||player.duration>600)return;
    const req=waveRequest=new AbortController();
    try{
      const response=await fetch(player.currentSrc,{signal:req.signal});
      if(!response.ok||response.status===206)return;
      const data=await response.arrayBuffer();
      const audio=await new OfflineAudioContext(1,1,11025).decodeAudioData(data);
      if(req.signal.aborted||current()!==t)return;
      const samples=audio.getChannelData(0),ctx=waveform.getContext('2d');
      ctx.clearRect(0,0,1080,28);ctx.fillStyle=getComputedStyle(root).getPropertyValue('--tone');
      for(let x=0;x<360;x++){
        let peak=0;
        for(let i=Math.floor(x*samples.length/360);i<(x+1)*samples.length/360;i+=4)peak=Math.max(peak,Math.abs(samples[i]));
        ctx.fillRect(x*3,14-peak*14,2,Math.max(1,28*peak));
      }
      waveform.hidden=false;
    }catch (error) { report('waveform.draw', error); }
  }
  player.addEventListener('loadedmetadata',wave);
  player.addEventListener('emptied',()=>{waveRequest?.abort();waveform.hidden=true});
  waveform.hidden=true;
  controls({api,button,node,tr});
  videoEdges({api,button,node,tr,read,write});
  prefs=preferences({api,invoke,node,button,tr,groups,options,presets,preset,essential,refresh,open,read,write,themes});
  refresh();update();labels();
}
