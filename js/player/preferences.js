import {ask} from './overlays.js';
import {dataPanel,feedback,symbol} from './interface.js';
import {menuCommands} from './commands.js';
const $=id=>document.getElementById(id);
const q=s=>document.querySelector(s);
const root=document.documentElement;
const captions={
  Main:['شريط التشغيل','Playback bar'],Mini:['المشغل المصغر','Mini player'],Fullscreen:['ملء الشاشة','Fullscreen'],
  Profiles:['التصميمات','Layouts'],Menu:['القوائم','Menus'],Style:['المظهر','Appearance'],
  Media:['الوسائط','Media'],Playback:['التشغيل','Playback'],Audio:['الصوت','Audio'],Video:['الفيديو','Video'],
  Subtitles:['الترجمة','Subtitles'],View:['العرض','View'],System:['البيانات والخصوصية','Data & privacy'],Help:['المساعدة','Help'],
  Essential:['الأساسي','Essential'],Standard:['القياسي','Standard'],Professional:['الاحترافي','Professional'],
  Cinema:['السينما','Cinema'],Music:['الموسيقى','Music'],Study:['الدراسة','Study']
};
const labels={
  muteBtn:'كتم الصوت',volumeSlider:'مستوى الصوت',toggleSidebarBtn:'إظهار القائمة أو إخفاؤها',closeSettingsBtn:'إغلاق الإعدادات',
  shuffleBtn:'تشغيل عشوائي',abLoopBtn:'تكرار جزء',prevBtn:'السابق',skipBackBtn:'ترجيع',playPauseBtn:'تشغيل وإيقاف مؤقت',
  skipForwardBtn:'تقديم',nextBtn:'التالي',repeatBtn:'التكرار',lyricsToggleBtn:'الكلمات',speedCycleBtn:'السرعة',
  eqToggleBtn:'معادل الصوت',addBookmarkBtn:'إضافة علامة',audioOutputBtn:'مخرج الصوت',dockFullscreenBtn:'ملء الشاشة',
  miniPrevBtn:'السابق',miniPlayBtn:'تشغيل وإيقاف مؤقت',miniNextBtn:'التالي',miniMuteBtn:'كتم الصوت',
  miniPinBtn:'التثبيت في المقدمة',miniSizeBtn:'حجم النافذة',fsPlayBtn:'تشغيل وإيقاف مؤقت',fsPrevFrameBtn:'الإطار السابق',
  fsNextFrameBtn:'الإطار التالي',fsTimeLabel:'الوقت',fsTitleLabel:'العنوان',fsSnapshotBtn:'لقطة شاشة',fsLyricsBtn:'الكلمات',
  prevFrameBtn:'الإطار السابق',nextFrameBtn:'الإطار التالي',snapshotBtn:'لقطة شاشة',audioOnlyViewBtn:'صوت فقط',
  subtitleBtn:'الترجمة',rotateVideoBtn:'تدوير الفيديو',pipBtn:'صورة داخل صورة',videoCastBtn:'بث إلى شاشة',
  miniPlayerBtn:'المشغل المصغر',pinWindowBtn:'التثبيت في المقدمة',themeToggleBtn:'الوضع الفاتح والداكن',langToggleBtn:'اللغة',
  openSettingsBtn:'الإعدادات',miniCloseBtn:'إغلاق',miniMinBtn:'تصغير',miniExpandBtn:'استعادة النافذة',fsExitBtn:'مغادرة ملء الشاشة'
};
export function preferences({api,invoke,node,button,tr,groups,options,presets,preset,essential,refresh,open,read,write,themes}){
  const text=key=>tr(...captions[key]);
  const en={fsTimeLabel:'Time',fsTitleLabel:'Title',fsLyricsBtn:'Lyrics',lyricsToggleBtn:'Lyrics',
    langToggleBtn:'Language',themeToggleBtn:'Light / dark mode',rotateVideoBtn:'Rotate video',openSettingsBtn:'Settings',
    skipBackBtn:'Skip back',skipForwardBtn:'Skip forward',speedCycleBtn:'Playback speed',audioOnlyViewBtn:'Audio only'};
  const original={};
  const body=q('#settingsModal .settings-body');
  const settingsTrigger=$('openSettingsBtn');
  settingsTrigger.addEventListener('click',()=>{
    const checkbox=body.querySelector('[data-setting=tray]');
    if(checkbox)checkbox.checked=read('tray',false);
  });
  function localize(){
    const aspect=$('setDefaultAspect');
    for(const option of aspect.options){
      if(option.value==='default')option.textContent=tr('افتراضي','Default');
      if(option.value==='fill')option.textContent=tr('ملء الإطار','Fill');
    }
    const mini=q('#menuBar [data-cmd="toggle-mini-player"] .menu-action-label');
    if(mini)mini.textContent=tr('المشغّل المصغّر','Mini player');
    for(const [id,ar] of Object.entries(labels)){
      const el=$(id);if(!el||id.endsWith('Label'))continue;
      if((id==='subtitleBtn'||id==='rotateVideoBtn')&&el.dataset.gestureHint)continue;
      original[id]??=el.getAttribute('aria-label')||el.title||id;
      el.title=tr(ar,en[id]||original[id]);el.setAttribute('aria-label',el.title);
    }
  }
  localize();
  const label=id=>tr(labels[id]||id,en[id]||original[id]||id);
  function tabs(body,keys,first,render){
    const nav=node('nav',null,null,'prefTabs');
    body.before(nav);
    function choose(k){
      for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.tab===k));
      body.scrollTop=0;render(k);
    }
    for(const key of keys)button(nav,text(key),()=>choose(key)).dataset.tab=key;
    choose(first);
    return nav;
  }
  function toggle(parent,title,key,initial=false){
    const row=node('label',parent,title,'prefLine');
    const input=node('input',row);
    input.type='checkbox';input.dataset.setting=key;
    input.checked=key==='tray'?read(key,false):options[key]??initial;
    input.onchange=()=>{
      if(key==='tray')write(key,input.checked);else options[key]=input.checked;
      refresh();
    };
  }
  // Keep the list in the modal's top layer instead of asking WebView2 to open a native popup.
  let closeChoices=()=>{};
  function showChoices(trigger,values,key,choose,initialKey){
    const wasOpen=trigger.getAttribute('aria-expanded')==='true';
    closeChoices();
    if(wasOpen)return;
    const dialog=$('playerUIDialog'),body=dialog.querySelector('.playerUIBody');
    const popup=node('div',dialog,null,'choiceList');
    popup.id='playerUIChoices';popup.setAttribute('role','listbox');
    popup.setAttribute('aria-labelledby','choiceLabel-'+key);
    trigger.setAttribute('aria-controls',popup.id);
    trigger.setAttribute('aria-expanded','true');
    const events=new AbortController();
    const signal=events.signal;
    const close=closeChoices=(restore=false)=>{
      events.abort();popup.remove();trigger.setAttribute('aria-expanded','false');
      trigger.removeAttribute('aria-controls');closeChoices=()=>{};
      if(restore&&trigger.isConnected)trigger.focus({preventScroll:true});
    };
    let index=Math.max(0,values.findIndex(row=>row[0]===trigger.dataset.value));
    const items=values.map((row,i)=>{
      const b=button(popup,tr(row[1],row[2]||row[0]),()=>{choose(row);close(true)});
      b.dataset.value=row[0];b.tabIndex=-1;b.setAttribute('role','option');
      b.setAttribute('aria-selected',String(index===i));
      if(key==='font')b.style.fontFamily='"'+row[0]+'",sans-serif';
      return b;
    });
    function focus(i){
      index=(i+items.length)%items.length;
      items[index].focus({preventScroll:true});
      const y=items[index].offsetTop;
      if(y<popup.scrollTop)popup.scrollTop=y;
      if(y+items[index].offsetHeight>popup.scrollTop+popup.clientHeight)popup.scrollTop=y+items[index].offsetHeight-popup.clientHeight;
    }
    function place(){
      const r=trigger.getBoundingClientRect(),d=dialog.getBoundingClientRect();
      const left=r.left-d.left-dialog.clientLeft,top=r.top-d.top-dialog.clientTop;
      const w=Math.min(dialog.clientWidth-20,Math.max(194,r.width));
      const below=dialog.clientHeight-top-r.height-12,above=top-12;
      popup.style.width=w+'px';
      popup.style.left=Math.max(10,Math.min(dialog.clientWidth-w-10,root.dir==='rtl'?left+r.width-w:left))+'px';
      const up=below<popup.scrollHeight+3&&above>below;
      popup.style.maxHeight=Math.max(40,up?above:below)+'px';
      popup.style.top=(up?top-popup.offsetHeight-4:top+r.height+4)+'px';
      popup.dataset.side=up?'up':'down';
    }
    place();
    focus(initialKey==='Home'?0:initialKey==='End'?items.length-1:index);
    popup.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==='Tab'){close(true);return}
      if(e.key==='Escape'){e.preventDefault();close(true);return}
      const pos={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:items.length-1}[e.key];
      if(Number.isInteger(pos)){e.preventDefault();focus(pos)}
      if(e.key==='Enter'||e.key===' '){e.preventDefault();items[index].click()}
    };
    dialog.addEventListener('pointerdown',e=>{if(!trigger.contains(e.target)&&!popup.contains(e.target))close()},{capture:true,signal});
    dialog.addEventListener('close',()=>close(),{signal});
    body.addEventListener('scroll',place,{passive:true,signal});
    window.addEventListener('resize',place,{signal});
  }
  function customize(){
    const box=open(tr('تخصيص الواجهة','Customize Interface'));
    const note=s=>node('p',box,s,'prefNote');
    const commit=()=>refresh();
    function select(key,title,values){
      const line=node('div',box,null,'prefLine');
      const titleEl=node('span',line,title);titleEl.id='choiceLabel-'+key;
      const input=button(line,'',()=>showChoices(input,values,key,choose),'playerUIBtn choiceButton');
      input.dataset.choiceKey=key;
      input.setAttribute('aria-haspopup','listbox');
      input.setAttribute('aria-expanded','false');
      input.setAttribute('aria-labelledby',titleEl.id+' choiceValue-'+key);
      const value=node('span',input);value.id='choiceValue-'+key;
      node('span',input,'⌄','choiceArrow').setAttribute('aria-hidden','true');
      function choose(row,save=true){
        input.dataset.value=row[0];value.textContent=tr(row[1],row[2]||row[0]);
        input.title=title+' · '+value.textContent;
        if(save){options[key]=row[0];commit()}
      }
      choose(values.find(v=>v[0]===options[key])||values[0],false);
      input.onkeydown=e=>{
        if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
          e.preventDefault();e.stopPropagation();showChoices(input,values,key,choose,e.key);
        }
      };
    }
    function render(key){
      closeChoices();
      box.replaceChildren();
      if(key==='Profiles'){
        note(tr('اختر توزيعاً جاهزاً لشريط التشغيل، ثم عدّل الأزرار من التبويبات الأخرى.','Choose a playback layout. Use the other tabs to adjust individual controls.'));
        const grid=node('div',box,null,'presetGrid');
        const hints=[
          ['تشغيل وتنقل فقط','Core controls'],['التنقل والكلمات','Skip and lyrics'],['كل أدوات التشغيل','All controls'],
          ['السرعة وملء الشاشة','Speed and fullscreen'],['التكرار ومعادل الصوت','Repeat and equalizer'],['تكرار جزء وعلامات','Loop and bookmarks']
        ];
        Object.keys(presets).forEach((name,i)=>{
          const b=button(grid,text(name),()=>{preset(name);commit();render(key)});
          b.dataset.preset=name;b.setAttribute('aria-pressed',String(options.preset===name));
          node('small',b,tr(...hints[i]));
        });
        const saved=read('profiles',[]);
        const row=node('div',box,null,'profileLine');
        const name=node('input',row);name.placeholder=tr('اسم التصميم الحالي','Current layout name');
        name.maxLength=64;name.setAttribute('aria-label',name.placeholder);
        button(row,tr('حفظ','Save'),async()=>{
          const title=name.value.trim();if(!title){name.focus();return}
          if(saved.some(p=>p.name===title)&&!await ask(tr('استبدال التصميم المحفوظ بهذا الاسم؟','Replace the layout with this name?')))return;
          if(!write('profiles',[...saved.filter(p=>p.name!==title),{name:title,layout:options}]))return;
          render(key);feedback(box,tr('حُفظ التصميم','Layout saved'));
        });
        function reset(value){
          for(const k in options)delete options[k];
          Object.assign(options,value);if(!options.Main)preset('Standard');commit();render(key)
        }
        button(row,tr('استعادة الافتراضي','Reset'),()=>reset({}));
        for(const p of saved)button(box,p.name,()=>reset(p.layout));
      }else if(key==='Style'){
        select('density',tr('كثافة القائمة','Queue density'),[['comfortable','مريحة','Comfortable'],['compact','مضغوطة','Compact'],['detailed','مفصّلة','Detailed']]);
        select('font',tr('الخط العربي','Arabic typeface'),[['ibm-plex-sans-arabic','آي بي إم بلكس','IBM Plex Arabic'],['El Messiri','المسيري','El Messiri'],['alexandria','الإسكندرية','Alexandria'],['readex-pro','ريدكس برو','Readex Pro'],['noto-naskh-arabic','نوتو نسخ','Noto Naskh Arabic']]);
        for(const [id,ar,eng,min,max,base,unit] of [['size','حجم الأيقونات','Icon size',14,26,18,'px'],['gap','المسافات','Spacing',2,16,6,'px'],['type','حجم العنوان','Title size',16,40,28,'px'],['glow','إضاءة الغلاف','Cover glow',0,100,35,'%'],['opacity','وضوح الخلفية','Background detail',0,100,70,'%']]){
          const row=node('label',box,tr(ar,eng),'prefLine');
          const input=node('input',row);
          Object.assign(input,{type:'range',min,max,value:parseInt(options[id]??base)});
          const value=node('output',row,input.value+unit);
          input.oninput=()=>{value.textContent=options[id]=input.value+unit;commit()};
        }
        toggle(box,tr('ألوان متغيرة من الغلاف','Dynamic cover colors'),'adaptive');
        toggle(box,tr('تقليل الحركة','Reduce motion'),'quiet');
      }else if(key==='Menu'){
        note(tr('اختر القوائم والأزرار الظاهرة بالأعلى. يظل العرض والإعدادات متاحين.','Choose top menus and buttons. View and Settings stay available.'));
        for(const el of document.querySelectorAll('#menuBar .menu-trigger')){
          if(el.dataset.i18n&&el.dataset.i18n!=='menuView')toggle(box,el.textContent.trim(),el.dataset.i18n,true);
        }
        for(const id of ['pinWindowBtn','themeToggleBtn','langToggleBtn'])if($(id))toggle(box,label(id),id,true);
      }else{
        if(key==='Main')toggle(box,label('miniPlayerBtn'),'miniPlayerBtn',true);
        if(key==='Mini')select('mini',tr('حجم الأزرار','Controls'),[['standard','قياسي','Standard'],['slim','نحيف','Slim'],['large','كبير','Large']]);
        note(key==='Fullscreen'?tr('أدوات الفيديو مشتركة. الكلمات اختيارية وتختفي مع شريط التحكم.','Video tools are shared. Lyrics are opt-in and hide with the bar.'):
          tr('حدّد الأزرار الظاهرة. استخدم الأسهم لترتيبها داخل كل مجموعة.','Check to show a control. Reorder within each group using the arrows.'));
        const ids=groups[key];
        const selected=(options[key]||ids.filter(id=>id!=='fsLyricsBtn')).filter(id=>ids.includes(id));
        const sections=new Map();
        for(const id of new Set([...selected,...ids])){
          const parent=id==='audioOutputBtn'?$(id)?.parentElement.parentElement:$(id)?.parentElement;
          if(!sections.has(parent))sections.set(parent,[]);
          sections.get(parent).push(id);
        }
        for(const items of sections.values()){
          const list=node('div',box,null,'prefList');
          const pinned = items.some(id => ['playPauseBtn','miniPlayBtn','fsPlayBtn','fsTitleLabel'].includes(id));
          for(const id of items){
            const line=node('div',list,null,'prefLine');
            const caption=node('label',line);
            const input=node('input',caption);input.type='checkbox';input.checked=selected.includes(id);
            input.disabled=essential.includes(id);input.dataset.control=id;
            node('span',caption,label(id));
            function save(value){
              const top=box.scrollTop;options[key]=value;if(key==='Main')options.preset='Custom';
              commit();render(key);box.querySelector('[data-control="'+id+'"]')?.focus({preventScroll:true});box.scrollTop=top;
            }
            input.onchange=()=>save(input.checked?[...selected,id]:selected.filter(x=>x!==id));
            if (pinned) continue;
            const active=items.filter(x=>selected.includes(x));
            const swap=(a,b)=>{
              if(!active.includes(a)||!active.includes(b)||a===b)return;
              const next=selected.slice();next[selected.indexOf(a)]=b;next[selected.indexOf(b)]=a;save(next);
            };
            for(const d of [-1,1]){
              const other=active[active.indexOf(id)+d];
              const b=button(line,d===1?'↓':'↑',()=>swap(id,other));
              symbol(b,d===1?'↓':'↑');b.title=(d===1?tr('لأسفل','Move down'):tr('لأعلى','Move up'))+' · '+label(id);
              b.setAttribute('aria-label',b.title);b.disabled=!input.checked||!other;
            }
            line.draggable=input.checked;
            line.ondragstart=e=>e.dataTransfer.setData('text/plain',id);
            line.ondragover=e=>e.preventDefault();
            line.ondrop=e=>{e.preventDefault();swap(id,e.dataTransfer.getData('text/plain'))};
          }
        }
      }
    }
    tabs(box,['Profiles','Main','Video','Menu','Mini','Fullscreen','Style'],'Profiles',render);
  }

  // Move the original settings controls once so their values and event handlers stay intact.
  const rows={
    Media:['setHistoryRecToggle'],Playback:['setDefaultSpeed','setResumeToggle'],Audio:['setDefaultVolume','setAudioDevice'],
    Video:['setDefaultAspect','setHwBadge'],Subtitles:['setSubtitleLang','setOpenSubStyleBtn'],View:['setOpenThemesBtn'],
    Help:['setAppVersionLabel'],System:[]
  };
  let advanced=read('advanced',false)===true;
  const level=node('div',null,null,'playerUILevel');
  level.setAttribute('role','group');
  body.before(level);
  function levels(){
    level.replaceChildren();
    level.setAttribute('aria-label',tr('نطاق الإعدادات','Settings scope'));
    for(const [value,ar,en] of [[false,'الأساسية','Basic'],[true,'المتقدمة','Advanced']]){
      const b=button(level,tr(ar,en),()=>{
        advanced=value;write('advanced',value);
        levels();render(active());body.scrollTop=0;
        level.querySelector('[aria-pressed=true]').focus();
      });
      b.dataset.level=value?'advanced':'basic';b.setAttribute('aria-pressed',String(advanced===value));
    }
  }
  levels();
  const panels={};
  for(const [k,ids] of Object.entries(rows)){
    const panel=panels[k]=node('section',body,null,'prefsPanel');
    for(const id of ids){const row=$(id)?.closest('.settings-row');if(row)panel.append(row)}
  }
  panels.System.append($('setExportBackupBtn').closest('.settings-group'));
  for(const group of body.querySelectorAll(':scope > .settings-group'))group.remove();
  const close=()=>$('closeSettingsBtn').click();
  // Re-read live menu state when the dialog opens and each time its tab changes.
  function render(key){
    for(const [k,panel] of Object.entries(panels)){
      panel.hidden=k!==key;
      if(panel.hidden)continue;
      panel.querySelector('.settingsExtras')?.remove();
      const extra=node('div',panel,null,'settingsExtras');
      if(k==='System'){
        toggle(extra,tr('عند الإغلاق، استمر في التشغيل بجوار الساعة','Keep playing in the tray on close'),'tray');
        dataPanel({extra,tr,node,button,invoke,api});
        continue;
      }
      if(!advanced){
        if(key==='View')button(extra,tr('تخصيص الواجهة','Customize interface'),()=>{close();customize()});
        continue;
      }
      menuCommands({api,node,button,tr,panel,key:k,extra,close});
    }
  }
  const active=()=>nav.querySelector('[aria-pressed=true]')?.dataset.tab||'Media';
  const makeNav=initial=>tabs(body,Object.keys(rows),initial,render);
  let nav=makeNav('Playback');
  new MutationObserver(()=>{
    localize();levels();
    const k=active();nav.remove();nav=makeNav(k);
  }).observe(root,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(()=>{
    if(!$('settingsModal').hidden){body.scrollTop=0;render(active())}
  }).observe($('settingsModal'),{attributes:true,attributeFilter:['hidden']});
  return {customize};
}
