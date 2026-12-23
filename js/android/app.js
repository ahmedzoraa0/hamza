import {worlds} from '../player/worlds.js';
import {parsePlaylistText} from '../modules/playlist-io.js';
import {items,displayName,clock,resume,parseCues} from './model.js';
import {$,el,icon,button,row,select,hold,sheet,dismiss,closeAll,confirmAction,notice,tr} from './ui.js';
import {api,native,pref,state,live,all,collect,save,emit,on,bind,design,remember,play,star,persistQueue,drawSpectrum,stop} from './session.js';
import {expand,setupPlayer} from './player.js';
import {settingsPage,run} from './options.js';

let page='library',filter='all',folder='',search='',query='',opening=false;
const body=$('page');
function titles(){
  return {library:tr('المكتبة','Library'),queue:tr('القوائم','Playlists'),theme:tr('الثيمات','Themes'),settings:tr('الإعدادات','Settings')};
}
function navigate(key){
  page=key;filter='all';folder='';search=query='';body.scrollTop=0;render();
}
function top(){
  const bar=$('bar'),tabs=$('tabs');
  bar.replaceChildren();tabs.replaceChildren();
  if(search){
    button(bar,'back',tr('رجوع','Back'),()=>navigate('library'));
    const input=el('input',bar,'field');
    input.type='search';input.placeholder=tr('ابحث بالاسم أو الفنان','Search title or artist');input.value=query;
    input.setAttribute('aria-label',input.placeholder);
    input.oninput=()=>{query=input.value;library()};input.focus();
  }else{
    const logo=el('img',bar);logo.src='brand/hamza-icon.svg';logo.alt='';
    el('h1',bar,'',page==='library'?'همزة':titles()[page]);
    if(page==='library')button(bar,'search',tr('بحث','Search'),()=>{search='yes';render()});
    if(page==='theme')button(bar,pref.theme==='dark'?'sun':'moon',tr('تغيير السطوع','Switch mode'),mode);
    if(page==='library'||page==='queue')button(bar,'add',tr('إضافة','Add'),openSheet).classList.add('accent');
  }
  for(const [key,title] of Object.entries(titles())){
    const b=button(tabs,key,title,()=>navigate(key),'tab');
    b.setAttribute('aria-pressed',key===page);
  }
}
function mode(){pref.theme=pref.theme==='dark'?'light':'dark';remember();design()}
function openSheet(){
  sheet(tr('إضافة للمكتبة','Add to library'),box=>{
    row(box,'audio',tr('فتح ملفات','Open files'),()=>open('files'));
    row(box,'folder',tr('فتح مجلد','Open folder'),()=>open('folder'));
    row(box,'phone',tr('فحص الصوت والفيديو على الجهاز','Scan device media'),()=>open('scan'));
    el('p',box,'hint',tr('الفحص يحتاج إذن قراءة الوسائط. تقدر تختار ملفات بعينها من غير الإذن ده.','Scanning needs media access. You can also choose individual files.'));
  });
}
async function open(kind,paths){
  if(opening)return;
  closeAll();opening=true;
  try{
    if(!api)throw Error();
    if(kind==='scan')notice(tr('جارٍ فحص الجهاز…','Scanning device…'));
    const result=await (kind==='scan'?api.scanDeviceMedia():kind==='folder'?api.selectFolder():paths?api.inspectPaths(paths):api.selectFiles());
    if(!result)return;
    if(result.permissionDenied){notice(tr('لم يتم السماح بالفحص. اختر ملفًا أو مجلدًا.','Access declined. Pick files or a folder.'));return}
    if(kind==='scan'){
      let count=0;
      for(const f of result.folders||[])count+=collect(f.entries,f.folderPath,f.folderName).length;
      save();navigate('library');notice(tr('عدد الملفات','Files found')+' · '+count);return;
    }
    const found=result.entries||[];
    for(const p of result.playlists||[]){
      const uris=parsePlaylistText(p.content,p.name).map(x=>x.location).filter(x=>x.startsWith('content://'));
      for(let i=0;i<uris.length;i+=200)found.push(...(await api.inspectPaths(uris.slice(i,i+200)))?.entries||[]);
    }
    const q=collect(found,result.folderPath||'picked',result.folderName||'');
    const cc=found.find(t=>t.kind==='subtitle');
    if(q.length){navigate('library');await play(q[0],q)}
    if(cc&&live.current?.kind==='video'){
      live.subtitles=parseCues(await api.readTextFile(cc.fullPath)||'');pref.cc=true;emit('time');
    }else if(!q.length)notice(tr('لم نجد ملفًا قابلًا للتشغيل','No playable media found'));
  }catch{notice(tr('تعذّر فتح الملفات. جرّب اختيارها من جديد.','Could not open files. Try selecting them again.'))}
  finally{opening=false}
}
function nameList(q){
  sheet(tr('حفظ قائمة التشغيل','Save playlist'),box=>{
    const input=el('input',box,'field');input.placeholder=tr('اسم القائمة','Playlist name');input.maxLength=90;
    button(box,'check',tr('حفظ','Save'),()=>{
      const name=input.value.trim();if(!name){input.focus();return}
      state.savedPlaylists.push({name,id:'list-'+Date.now(),createdAt:Date.now(),trackCount:q.length,
        nativeFilePaths:q.map(t=>t.fullPath),trackKeys:q.map(t=>t.key),trackMeta:q.map(({name,key,fullPath,kind})=>({name,key,fullPath,kind}))});
      save();closeAll();render();notice(tr('تم حفظ القائمة','Playlist saved'));
    },'primary');
  });
}
function menu(t,q,isQueue){
  sheet(displayName(t),box=>{
    row(box,'play',tr('تشغيل','Play'),()=>{closeAll();play(t,q)});
    row(box,'heart',state.starredKeys.includes(t.key)?tr('إزالة من المفضلة','Unfavourite'):tr('إضافة للمفضلة','Favourite'),()=>{closeAll();star(t)});
    if(live.current&&!live.queue.some(a=>a.key===t.key)){
      row(box,'queue',tr('تشغيل بعد الحالي','Play next'),()=>{
        live.queue.splice(live.queue.indexOf(live.current)+1,0,t);persistQueue();closeAll();emit('controls');
      });
    }
    if(isQueue&&live.current!==t)row(box,'delete',tr('إزالة من دور التشغيل','Remove from queue'),()=>{
      live.queue=live.queue.filter(a=>a!==t);persistQueue();closeAll();emit('controls');
    });
    row(box,'add',tr('إضافة إلى قائمة','Add to playlist'),()=>sheet(tr('القوائم','Playlists'),list=>{
      row(list,'add',tr('قائمة جديدة','New playlist'),()=>nameList([t]));
      for(const p of state.savedPlaylists)row(list,'queue',p.name,()=>{
        if(!(p.nativeFilePaths||[]).includes(t.fullPath)){
          (p.nativeFilePaths??=[]).push(t.fullPath);(p.trackKeys??=[]).push(t.key);
          (p.trackMeta??=[]).push(t);p.trackCount=p.nativeFilePaths.length;save();
        }
        closeAll();render();
      });
    }));
    row(box,'info',tr('تفاصيل الملف','File details'),()=>run('info',t));
  });
}
function list(host,q,isQueue=false){
  const list=el('div',host,'tracks');
  let i=0;
  function batch(){
    const end=Math.min(q.length,i+60);
    for(;i<end;i++){
      const t=q[i],r=el('div',list,'item');
      if(t.key===live.current?.key)r.classList.add('active');
      const b=button(r,t.kind,displayName(t),()=>{closeAll();if(t===live.current)expand();else play(t,q)},'itemName');
      const label=b.lastChild;label.dir='auto';
      const details=[t.artist,t.name.includes('.')?t.name.split('.').pop().toUpperCase():'',t.duration?clock(t.duration):'',resume(state,t)?'↻ '+clock(resume(state,t)):''].filter(Boolean);
      el('small',b,'',details.join('  ·  ')).dir='auto';
      const more=()=>menu(t,q,isQueue);
      hold(b,more);button(r,'more',tr('خيارات','Options')+' '+displayName(t),more);
    }
    if(i<q.length){const b=button(list,'down',tr('عرض المزيد','Show more'),()=>{b.remove();batch()},'row')}
  }
  batch();
}
function queue(host){
  el('h2',host,'',tr('دور التشغيل','Play queue')+' · '+live.queue.length);
  if(!live.queue.length){row(host,'add',tr('فتح ملفات','Open files'),openSheet);return}
  row(host,'save',tr('حفظ كقائمة','Save as playlist'),()=>nameList(live.queue));
  list(host,live.queue,true);
  row(host,'delete',tr('إيقاف وإفراغ الدور','Stop and clear queue'),()=>confirmAction(tr('إفراغ دور التشغيل؟','Clear the queue?'),stop));
}
function lists(){
  el('h2',body,'',tr('القوائم المحفوظة','Saved playlists'));
  if(!state.savedPlaylists.length)el('p',body,'hint',tr('افتح ملفات واحفظ دور التشغيل هنا.','Open some media and save your queue here.'));
  for(const p of state.savedPlaylists)row(body,'queue',p.name,()=>{
    const byPath=new Map([...items(p.trackMeta),...all()].map(t=>[t.fullPath,t]));
    const q=(p.nativeFilePaths||[]).map(x=>byPath.get(x)).filter(Boolean);
    sheet(p.name,box=>{
      if(q.length){
        row(box,'play',tr('تشغيل الكل','Play all'),()=>{closeAll();play(q[0],q)});
        list(box,q);
      }else row(box,'folder',tr('اختر الملفات من الجهاز','Choose files on this device'),()=>open('files'));
      row(box,'delete',tr('حذف القائمة فقط','Delete playlist only'),()=>confirmAction(tr('حذف القائمة؟','Delete playlist?'),()=>{
        state.savedPlaylists=state.savedPlaylists.filter(v=>v!==p);save();render();
      }));
    });
  },p.trackCount||0);
  queue(body);
}
function welcome(){
  const empty=el('section',body,'welcome');
  const illustration=el('div',empty,'illustration');
  const canvas=el('canvas',illustration);
  requestAnimationFrame(()=>drawSpectrum(canvas));
  el('h2',empty,'',tr('ابدأ مكتبتك','Start your library'));
  el('p',empty,'hint',tr('اختر صوتًا أو فيديو من جهازك','Choose audio or video on your device'));
  const group=el('div',empty,'opening');
  button(group,'play',tr('فتح ملفات','Open files'),()=>open('files'),'primary');
  button(group,'folder',tr('فتح مجلد','Open folder'),()=>open('folder'),'secondary');
  button(empty,'phone',tr('فحص وسائط الجهاز','Scan device media'),()=>open('scan'),'link');
}
function library(){
  body.replaceChildren();const tracks=all();
  if(!tracks.length&&!search){welcome();return}
  const options=[['all',tr('الكل','All')],['audio',tr('الصوت','Audio')],['video',tr('الفيديو','Video')],['star',tr('المفضلة','Favourites')],['history',tr('السجل','History')],['folders',tr('المجلدات','Folders')]];
  select(body,'',options,filter,k=>{filter=k;folder='';library()});
  let q=tracks;
  if(filter==='folders'){
    if(!folder){
      for(const f of state.mediaLibrary.folders)row(body,'folder',f.name||tr('ملفات مختارة','Picked files'),()=>{folder=f.path;library()},f.items.length);
      return;
    }
    row(body,'back',tr('كل المجلدات','All folders'),()=>{folder='';library()});
    q=items(state.mediaLibrary.folders.find(f=>f.path===folder)?.items);
  }else if(filter==='history')q=items(state.watchHistory);
  else if(filter==='star')q=q.filter(t=>state.starredKeys.includes(t.key));
  else if(filter!=='all')q=q.filter(t=>t.kind===filter);
  if(query)q=q.filter(t=>[t.name,t.title,t.artist,t.album].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const last=tracks.find(t=>t.key===state.trackKey);
  if(!search&&filter==='all'&&last&&!live.current){
    const hero=button(body,'play',tr('متابعة التشغيل','Continue playing'),()=>{
      const index=new Map(tracks.map(t=>[t.fullPath,t]));
      const restored=state.nativeTrackPaths.map(p=>index.get(p)).filter(Boolean);
      play(last,restored.includes(last)?restored:tracks);
    },'resume');
    el('b',hero,'',displayName(last)).dir='auto';el('small',hero,'',clock(resume(state,last)));
  }
  el('h2',body,'',tr('مكتبتك','Your library')+' · '+q.length);
  if(!q.length)el('p',body,'hint',tr('مفيش ملفات هنا حاليًا','Nothing here yet'));
  list(body,q);
}
function themes(){
  select(body,'', [['dark',tr('داكن','Dark')],['light',tr('فاتح','Light')]],pref.theme,k=>{if(k!==pref.theme)mode()});
  const grid=el('div',body,'worlds');
  for(const w of worlds){
    const b=button(grid,null,tr(w.nameAr,w.nameEn),()=>{
      pref.skin=w.id;remember();design();
    },'world');
    b.dataset.skin=w.id;b.style.setProperty('--world',w.color);b.setAttribute('aria-pressed',pref.skin===w.id);
    const shape=icon('theme');shape.setAttribute('viewBox','-6 -6 112 112');shape.firstChild.setAttribute('d',w.path);
    b.prepend(shape);if(pref.skin===w.id)b.append(icon('check'));
  }
}
function render(){
  const y=body.scrollTop;top();body.replaceChildren();
  if(page==='library')library();else if(page==='queue')lists();else if(page==='theme')themes();else settingsPage(body,()=>navigate('theme'),openSheet);
  body.scrollTop=y;
}
const playerBack=setupPlayer(k=>k==='queue'?sheet(tr('القائمة','Queue'),queue):run(k));
window.__aazHandleAndroidBack=()=>{
  if(dismiss()||playerBack())return true;
  if(folder){folder='';library();return true}
  if(page!=='library'||search||filter!=='all'){navigate('library');return true}
  return false;
};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('drawer').open)window.__aazHandleAndroidBack()});
on('design',render);on('library',render);bind();design();
api?.onOpenExternal(uris=>open('intent',uris));
api?.getLaunchFiles().then(uris=>{if(uris?.length)open('intent',uris)});
window.addEventListener('unhandledrejection',()=>notice(tr('تعذّر تنفيذ الطلب','Could not complete this action')));
