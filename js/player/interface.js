import {ask} from './overlays.js';
const paths = {
  '⇲':'M4 4l13 13M8 17h9V8M3 21h18',
  '▦':'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  '×':'M6 6l12 12M6 18L18 6', '↓':'M12 4v16m-7-7 7 7 7-7',
  '↑':'M12 20V4m-7 7 7-7 7 7','•••':'M5 12h.1M12 12h.1M19 12h.1'
};
export function symbol(button,label){
  if(!Object.hasOwn(paths,label))return;
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  for(const [k,v] of Object.entries({width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':label==='•••'?4:1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))svg.setAttribute(k,v);
  path.setAttribute('d',paths[label]);svg.append(path);button.replaceChildren(svg);
}

export function feedback(parent,text,error=false){
  const status=parent.querySelector(':scope > .playerUIFeedback')||document.createElement('div');
  status.className='playerUIFeedback';status.setAttribute('role',error?'alert':'status');
  if(!status.parentNode)parent.prepend(status);
  status.textContent=text;status.scrollIntoView?.({block:'nearest'});
  clearTimeout(status.timer);status.timer=setTimeout(()=>status.remove(),5500);
}
export function dataPanel({extra,tr,node,button,invoke,api}){
  const title=node('h3',extra,tr('التخزين والخصوصية','Storage and privacy'));
  const details=node('p',extra,'','storageNote');
  const group=node('div',extra,null,'storageTools');
  const format=n=>new Intl.NumberFormat(document.documentElement.lang,{maximumFractionDigits:2}).format(n/1048576)+' '+tr('م.ب','MiB');
  async function refresh(){
    let size=0;
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      size+=2*(key.length+(localStorage.getItem(key)||'').length);
    }
    details.textContent=tr('بيانات الواجهة تقريباً ','Estimated local preferences and library ')+format(size);
    try{
      const result=await invoke('player_privacy',{action:'status'});
      details.textContent+=tr(' · ملفات مؤقتة ',' · Temporary media ')+format(result.bytes);
      playlist.checked=result.playlist;playlist.disabled=false;
      access.checked=result.remember;access.disabled=false;
      forget.disabled=!result.count;clean.disabled=!result.bytes;
      forget.title=tr('نسيان المسارات المحفوظة، العدد ','Forget remembered paths, count ')+result.count;
    }catch{details.textContent+=tr(' · أدوات الملفات متاحة في تطبيق ويندوز',' · File tools require the Windows app')}
  }
  const savedLine=node('label',group,tr('تذكّر ملفات القوائم المحفوظة بعد الإغلاق','Keep access to saved playlist files'),'prefLine');
  const playlist=node('input',savedLine);playlist.type='checkbox';playlist.disabled=true;
  playlist.onchange=()=>run(playlist.checked?'playlist-on':'playlist-off');
  const line=node('label',group,tr('تذكّر كل الملفات والمجلدات المختارة','Remember all selected files and folders'),'prefLine');
  const access=node('input',line);access.type='checkbox';access.disabled=true;
  async function run(action){
    try{
      await invoke('player_privacy',{action});
      feedback(extra,action==='clean'?tr('تم تنظيف النسخ غير المستخدمة.','Unused copies cleared.'):tr('تم تحديث أذونات الجلسات القادمة.','Future access preferences updated.'));
    }catch{feedback(extra,tr('تعذّر إتمام الطلب. أغلق الملفات المستخدمة وأعد المحاولة.','Could not complete the request. Close active files and retry.'),true)}
    await refresh();
  }
  access.onchange=()=>run(access.checked?'enable':'disable');
  const forget=button(group,tr('نسيان الأذونات المحفوظة','Forget saved access'),async()=>{
    if(await ask(tr('ستحتاج إلى اختيار الملفات مجدداً في الجلسة التالية. هل تريد المتابعة؟','You will need to select files again next session. Continue?')))run('forget')
  });
  const clean=button(group,tr('تنظيف النسخ المؤقتة غير المستخدمة','Clear unused temporary copies'),()=>run('clean'));
  forget.disabled=clean.disabled=true;
  node('p',extra,tr('إيقاف أي خيار يمسح أذوناته فقط. لنسيان كل المسارات استخدم زر نسيان الأذونات. لا تتغيّر ملفاتك الأصلية.','Turning off each option clears its own grants. Forget saved access clears both. Original files are untouched.'),'storageNote');
  const clear=button(extra,tr('مسح سجل التشغيل ونسيان الأذونات','Clear history and forget access'),async()=>{
    if(!await ask(tr('مسح السجل والأذونات المحفوظة؟ ستظل القوائم محفوظة.','Clear history and remembered access? Playlists will be kept.')))return;
    try{
      await invoke('player_privacy',{action:'forget'});
      api.library().historyManager.clearAll();
      api.library().renderHistory?.();
      if(JSON.parse(localStorage.getItem('hamza_media_player_state_v4')||'{}').watchHistory?.length)throw Error('History not saved');
      window.dispatchEvent(new Event('playerUI-history-reset'));
      feedback(extra,tr('تم مسح السجل والأذونات المحفوظة.','History and remembered access cleared.'));
    }catch{feedback(extra,tr('تعذّر إكمال المسح. تحقّق من التخزين.','Could not complete cleanup. Check storage.'),true)}
    await refresh();
  });
  clear.classList.add('careful');
  refresh();
}

// Retain each control's English name across language changes. Dynamic names
// (play/pause, repeat and favorites) are handled by the player's own updates.
const arabicNames={
  'همزة بلاير Tabs':'تبويبات همزة بلاير','Open new tab':'فتح تبويب جديد','Split view':'تقسيم العرض',
  'Application Menu Bar':'شريط القوائم','Desktop Menus':'قوائم التطبيق','Theme Styles':'السمات',
  'Media Viewport':'منطقة عرض الوسائط','Hide this update until the next version':'إخفاء هذا التحديث حتى الإصدار التالي',
  'Dismiss saved session':'إخفاء الجلسة المحفوظة','Dismiss message':'إغلاق الرسالة',
  'Mini Player Controls':'أدوات المشغّل المصغّر','Mini Player Seek':'موضع التشغيل المصغّر',
  'Mini Player Volume':'صوت المشغّل المصغّر','Player Context Menu':'قائمة المشغّل','Reset zoom':'إعادة ضبط التكبير',
  'Fullscreen seek bar':'موضع التشغيل في ملء الشاشة','Mute / Unmute':'كتم الصوت أو تشغيله','Volume':'مستوى الصوت',
  'Visual style':'النمط المرئي','Visualizer style':'نمط المؤثرات الصوتية المرئية',
  'Visualizer colours':'ألوان المؤثرات المرئية','Sensitivity':'الحساسية','5-Band Player Equalizer':'معادل الصوت خماسي النطاقات',
  'Preamp Boost':'تضخيم أولي','Track Bookmarks':'علامات المقطع','Resize playlist sidebar':'تغيير عرض القائمة',
  'Playlist and Library Sidebar':'قائمة التشغيل والمكتبة','Sidebar View':'عرض الشريط الجانبي',
  'Playlist Power Tools':'أدوات قائمة التشغيل','New saved playlist name':'اسم القائمة الجديدة',
  'Cancel save':'إلغاء الحفظ','Playlist media filter':'تصفية وسائط القائمة','Filter playlist tracks':'البحث في القائمة',
  'Loaded media items':'الوسائط المحمّلة','Search saved playlists':'البحث في القوائم المحفوظة',
  'Saved Playlists Library':'القوائم المحفوظة','Rescan all folders':'إعادة فحص جميع المجلدات',
  'Library media type filter':'تصفية المكتبة حسب النوع','Search library files':'البحث في المكتبة',
  'Media Library Files':'ملفات المكتبة','Playback Controls Dock':'شريط التشغيل','Seek timeline':'موضع التشغيل',
  'Star track':'إضافة إلى المفضلة','Repeat mode: Off':'التكرار متوقف','Select audio output device':'اختيار مخرج الصوت',
  'Audio Output Device':'مخرج الصوت','Refresh audio devices':'تحديث أجهزة الصوت','Return to player':'العودة إلى المشغّل',
  'Close shortcuts':'إغلاق الاختصارات','Close subtitle settings':'إغلاق إعدادات الترجمة',
  'Installed fonts':'الخطوط المثبتة','Playlist Track Menu':'خيارات المقطع','Saved Playlist Menu':'خيارات القائمة المحفوظة',
  'Close cast panel':'إغلاق لوحة البث','Color Mode':'نمط الألوان','Close theme playerUI':'إغلاق السمات',
  'Theme styles':'السمات','Lyrics and translation':'الكلمات والترجمة','Lock Screen Orientation':'قفل اتجاه الشاشة',
  'Open lyrics':'فتح الكلمات','Close lyrics':'إغلاق الكلمات','Mobile Navigation':'التنقل'
};
export function accessibleNames(){
  const entries=[];
  for(const el of document.querySelectorAll('[aria-label]')){
    const name=el.getAttribute('aria-label'),ar=arabicNames[name];
    if(ar)entries.push([el,name,ar]);
  }
  const sync=()=>{
    for(const [el,en,ar] of entries){
      const current=el.getAttribute('aria-label');
      if(current===en||current===ar)el.setAttribute('aria-label',document.documentElement.lang==='ar'?ar:en);
    }
  };
  sync();new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
