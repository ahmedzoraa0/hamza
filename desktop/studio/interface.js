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
  const status=parent.querySelector(':scope > .studioFeedback')||document.createElement('div');
  status.className='studioFeedback';status.setAttribute('role',error?'alert':'status');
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
      const result=await invoke('studio_privacy',{action:'status'});
      details.textContent+=tr(' · ملفات مؤقتة ',' · Temporary media ')+format(result.bytes);
      access.checked=result.remember;access.disabled=false;
      forget.disabled=!result.count;clean.disabled=!result.bytes;
      forget.title=tr('مسارات محفوظة ','Remembered paths ')+result.count;
    }catch{details.textContent+=tr(' · أدوات الملفات متاحة في تطبيق ويندوز',' · File tools require the Windows app')}
  }
  const line=node('label',group,tr('تذكّر أذونات الملفات بعد الإغلاق','Remember file access between sessions'),'prefLine');
  const access=node('input',line);access.type='checkbox';access.disabled=true;
  async function run(action){
    try{
      await invoke('studio_privacy',{action});
      feedback(extra,action==='clean'?tr('تم تنظيف النسخ غير المستخدمة.','Unused copies cleared.'):tr('تم تحديث أذونات الجلسات القادمة.','Future access preferences updated.'));
    }catch{feedback(extra,tr('تعذّر إتمام الطلب. أغلق الملفات المستخدمة وأعد المحاولة.','Could not complete the request. Close active files and retry.'),true)}
    await refresh();
  }
  access.onchange=()=>run(access.checked?'enable':'disable');
  const forget=button(group,tr('نسيان الأذونات المحفوظة','Forget saved access'),()=>{
    if(confirm(tr('ستحتاج إلى اختيار الملفات مجدداً في الجلسة التالية. هل تريد المتابعة؟','You will need to select files again next session. Continue?')))run('forget')
  });
  const clean=button(group,tr('تنظيف النسخ المؤقتة غير المستخدمة','Clear unused temporary copies'),()=>run('clean'));
  forget.disabled=clean.disabled=true;
  node('p',extra,tr('إيقاف التذكّر يمسح الأذونات المحفوظة. يظل الوصول الحالي سارياً حتى إغلاق التطبيق. لا تتغيّر ملفاتك الأصلية.','Turning this off removes remembered permissions. Current access lasts until exit. Original files are untouched.'),'storageNote');
  const clear=button(extra,tr('مسح سجل التشغيل ونسيان الأذونات','Clear history and forget access'),async()=>{
    if(!confirm(tr('مسح السجل والأذونات المحفوظة؟ ستظل القوائم محفوظة.','Clear history and remembered access? Playlists will be kept.')))return;
    try{
      await invoke('studio_privacy',{action:'forget'});
      api.library().historyManager.clearAll();
      api.library().renderHistory?.();
      if(JSON.parse(localStorage.getItem('aaz_media_player_state_v4')||'{}').watchHistory?.length)throw Error('History not saved');
      window.dispatchEvent(new Event('studio-history-reset'));
      feedback(extra,tr('تم مسح السجل والأذونات المحفوظة.','History and remembered access cleared.'));
    }catch{feedback(extra,tr('تعذّر إكمال المسح. تحقّق من التخزين.','Could not complete cleanup. Check storage.'),true)}
    await refresh();
  });
  clear.classList.add('careful');
  refresh();
}
