import {readLyrics,putLyrics} from '../player/data.js';
import {parseLyricsText} from '../modules/lyrics-panel.js';
import {sanitizeSubtitleStyle} from '../modules/subtitle-style.js';
import {$,el,button,row,toggle,slider,select,sheet,dismiss,closeAll,confirmAction,tr,notice} from './ui.js';
import {api,native,state,settings,store,pref,live as s,emit,on,remember,design,mix,save,seek,stop} from './session.js';
import {setVolume} from './player.js';
import {presets,clock,rates,atTime,displayName,parseCues} from './model.js';
const speedList=rates.map(n=>[n,n+'×']);
const set=(key,value)=>{pref[key]=value;remember()};
const change=(key,value)=>{set(key,value);design()};
const setting=(key,v)=>{settings[key]=v;save()};
const bool=(host,label,key)=>toggle(host,label,pref[key],v=>set(key,v));
const message=()=>notice(tr('تعذّر قراءة الملف','Unable to read file'));
async function textFile(){
  const uri=await api.selectText();if(!uri)return;
  const text=await api.readTextFile(uri);
  if(!text)message();return text;
}
function equalizer(box){
  const presets={flat:[0,0,0,0,0],voice:[-3,-1,2,4,1],bass:[6,3,0,0,0],soft:[2,1,0,-2,-3]};
  const names=[tr('متوازن','Flat'),tr('الكلام','Speech'),tr('جهير','Bass'),tr('هادئ','Soft')];
  function apply(){mix();save();remember()}
  const choices=select(box,'',Object.keys(presets).map((k,i)=>[k,names[i]]),state.eqPreset,k=>{
    state.eqPreset=k;state.eqGains=[...presets[k]];apply();box.replaceChildren();equalizer(box);
  });
  ['60 Hz','250 Hz','1 kHz','4 kHz','12 kHz'].forEach((label,i)=>{
    slider(box,label,state.eqGains[i],-12,12,1,v=>{
      state.eqGains[i]=v;state.eqPreset='custom';for(const b of choices.children)b.setAttribute('aria-pressed','false');apply();
    },' dB');
  });
  for(const [key,a,b] of [['repair','توازن تلقائي للقناة الصامتة','Repair a silent channel'],['normalize','توحيد مستوى الصوت','Normalize volume'],
    ['mono','دمج القناتين','Mix to mono'],['swap','تبديل اليمين واليسار','Swap channels'],['compress','تخفيف الأصوات العالية','Compress peaks']]){
    toggle(box,tr(a,b),!!pref.mix[key],v=>{pref.mix[key]=v;apply()});
  }
  slider(box,tr('توازن اليمين واليسار','Left / right balance'),pref.mix.balance,-100,100,1,v=>{pref.mix.balance=v;apply()});
  el('p',box,'hint',tr('المعادل متاح للصوت الأحادي والثنائي المفكوك على الجهاز.','Applies to locally decoded mono and stereo PCM.'));
}
function appearance(box){
  const range=(key,a,b,min,max)=>slider(box,tr(a,b),pref[key],min,max,1,v=>change(key,v));
  select(box,tr('كثافة القائمة','List density'),[['comfortable',tr('مريحة','Comfortable')],['compact',tr('مضغوطة','Compact')],['detailed',tr('مفصّلة','Detailed')]],pref.density,v=>change('density',v));
  select(box,tr('الخط','Font'),[['Cairo',tr('القاهرة','Cairo')],['sans-serif',tr('خط الجهاز','System')],['serif',tr('نسخ','Serif')]],pref.font,v=>change('font',v));
  range('titleSize','حجم العنوان','Title size',16,34);range('iconSize','حجم الأيقونات','Icon size',18,30);
  range('glow','إضاءة الغلاف','Cover glow',0,100);range('opacity','وضوح الزخارف','Background detail',0,100);
  for(const [key,a,b] of [['quiet','تقليل الحركة','Reduce motion'],['viz','مؤثرات الصوت','Visualizer'],['adaptive','ألوان الغلاف المتغيّرة','Use cover colors']]){
    toggle(box,tr(a,b),pref[key],v=>change(key,v));
  }
}
function layouts(box){
  const names=['الأساسي','القياسي','الاحترافي','السينما','الموسيقى','الدراسة'];
  select(box,tr('تصميم شريط التشغيل','Playback layout'),Object.keys(presets).map((k,i)=>[k,tr(names[i],k)]),pref.preset,key=>{
    pref.preset=key;pref.tools=[...presets[key]];remember();emit('controls');box.replaceChildren();layouts(box);
  });
  const tools={lyrics:tr('الكلمات','Lyrics'),speed:tr('السرعة','Speed'),eq:tr('معادل الصوت','Equalizer'),mark:tr('العلامات','Bookmarks'),
    ab:tr('تكرار جزء','Loop section'),queue:tr('القائمة','Queue'),sleep:tr('مؤقت النوم','Sleep timer'),info:tr('التفاصيل','Details'),pip:tr('صورة داخل صورة','Picture in picture')};
  for(const key of new Set([...pref.tools,...Object.keys(tools)])){
    if(!tools[key])continue;
    const line=el('div',box,'item');
    const i=pref.tools.indexOf(key);
    const edit=fn=>{fn();pref.preset='Custom';remember();emit('controls');box.replaceChildren();layouts(box)};
    toggle(line,tools[key],i>=0,v=>edit(()=>v?pref.tools.push(key):pref.tools.splice(i,1)));
    if(i>0)button(line,'up',tr('تحريك لأعلى','Move up'),()=>edit(()=>pref.tools.splice(i-1,0,...pref.tools.splice(i,1))));
    if(i>=0&&i<pref.tools.length-1)button(line,'down',tr('تحريك لأسفل','Move down'),()=>edit(()=>pref.tools.splice(i+1,0,...pref.tools.splice(i,1))));
  }
}
function style(box){
  const st=pref.style;
  const sample=el('div',box,'sample',tr('معاينة الترجمة','Subtitle preview'));
  function update(){
    sample.style.color=st.textColor;sample.style.fontSize=Math.min(38,st.fontSize)+'px';
    sample.style.backgroundColor='rgba(0,0,0,'+st.bgOpacity/100+')';
    remember();emit('surface');
  }
  update();
  for(const [k,a,b,min,max] of [['fontSize','حجم الخط','Size',14,72],['bottomOffset','الارتفاع','Bottom offset',0,40],
    ['bgOpacity','عتامة الخلفية','Background opacity',0,100],['outlineWidth','سُمك الحد','Outline width',0,5]]){
    slider(box,tr(a,b),st[k],min,max,1,v=>{st[k]=v;update()});
  }
  select(box,tr('لون النص','Text colour'),[['#ffffff',tr('أبيض','White')],['#ffe487',tr('أصفر','Yellow')],['#95ffce',tr('أخضر','Green')]],st.textColor,v=>{st.textColor=v;update()});
  row(box,'rotate',tr('استعادة الافتراضي','Reset'),()=>{pref.style=sanitizeSubtitleStyle({});box.replaceChildren();style(box)});
}
function subtitles(box){
  toggle(box,tr('إظهار الترجمة','Show subtitles'),pref.cc,v=>{set('cc',v);emit('time')});
  bool(box,tr('البحث التلقائي بجانب الفيديو','Find nearby subtitles'),'autoSub');
  select(box,tr('لغة الترجمة','Subtitle language'),[['auto',tr('تلقائي','Auto')],['ar','العربية'],['en','English']],settings.defaultSubtitleLang,v=>setting('defaultSubtitleLang',v));
  row(box,'edit',tr('شكل الترجمة','Subtitle style'),()=>sheet(tr('شكل الترجمة','Subtitle style'),style));
  if(s.current?.kind!=='video')return;
  row(box,'folder',tr('تحميل ملف SRT أو VTT','Load SRT or VTT'),async()=>{
    const track=s.current,text=await textFile();if(!text||s.current!==track)return;
    const cues=parseCues(text);
    if(!cues.length){message();return}
    s.subtitles=cues;set('cc',true);emit('time');closeAll();
  });
  if(s.subtitles.length)slider(box,tr('تأخير الترجمة','Subtitle delay'),pref.offset,-10,10,.1,v=>{set('offset',v);emit('time')},' s');
  for(const t of s.tracks.text)row(box,'cc',t.label||t.lang||String(t.index+1),()=>{
    s.subtitles=[];native.setSubtitleTrack(t.index);set('cc',true);closeAll();
  },t.selected&&!s.subtitles.length?'✓':'');
}
function aspect(box){
  select(box,tr('أبعاد الصورة','Aspect ratio'),[['default',tr('الأصلية','Original')],['16:9','16:9'],['4:3','4:3'],['21:9','21:9'],['16:10','16:10'],['1:1','1:1'],['fill',tr('ملء','Fill')]],s.aspect,v=>{
    s.aspect=v;setting('defaultAspectRatio',v);s.zoom=1;s.dx=s.dy=0;emit('surface');
  });
  bool(box,tr('إيماءات الفيديو','Video gestures'),'gestures');
  toggle(box,tr('صورة داخل صورة عند المغادرة','PiP on leaving the app'),pref.autoPip,v=>{set('autoPip',v);api?.setAutoPip(v)});
  el('p',box,'hint',tr('انقر مرتين على أحد الجانبين للتخطي، واضغط باستمرار لسرعة ٢×. اسحب يمينًا ويسارًا للتنقّل، أو رأسيًا على اليمين للصوت وعلى اليسار للسطوع.','Double tap either side to skip. Hold for 2×. Swipe across to seek, or vertically on the right for volume and left for brightness.'));
}
function audio(box){
  slider(box,tr('مستوى الصوت الافتراضي','Default volume'),Math.round(settings.defaultVolume*100),0,100,1,v=>{
    setting('defaultVolume',v/100);if(s.current)setVolume(v/100);else s.volume=v/100;
  },'%');
  row(box,'eq',tr('معادل الصوت والقنوات','Equalizer and channels'),()=>run('eq'));
  if(s.tracks.audio.length>1)for(const t of s.tracks.audio)row(box,'volume',t.label||t.lang||String(t.index+1),()=>{
    native.setAudioTrack(t.index);closeAll();
  },t.selected?'✓':t.codec);
}
function playback(box){
  select(box,tr('السرعة الافتراضية','Default speed'),speedList,settings.defaultPlaybackRate,v=>{
    setting('defaultPlaybackRate',v);s.rate=v;native?.setRate(v);emit('controls');
  });
  toggle(box,tr('الاستكمال من آخر موضع','Resume from last position'),settings.resumePreviousPosition,v=>setting('resumePreviousPosition',v));
  bool(box,tr('تشغيل المقطع التالي تلقائيًا','Automatically play next'),'advance');
  select(box,tr('مدة التخطي بالثواني','Skip interval in seconds'),[5,10,15,30,60].map(n=>[n,String(n)]),pref.skip,v=>{set('skip',v);emit('controls')});
  if(pref.advanced){
    row(box,'clock',tr('مؤقت النوم','Sleep timer'),()=>run('sleep'));
    if(s.current)row(box,'mark',tr('العلامات','Bookmarks'),()=>run('mark'));
  }
}
function data(box){
  toggle(box,tr('تسجيل سجل التشغيل','Record playback history'),settings.recordWatchHistory,v=>setting('recordWatchHistory',v));
  row(box,'delete',tr('مسح السجل','Clear history'),()=>confirmAction(tr('مسح سجل التشغيل؟','Clear history?'),()=>{state.watchHistory=[];save();emit('library')}));
  row(box,'save',tr('تصدير نسخة احتياطية','Export backup'),async()=>{
    if(!save())return;
    const result=await api.saveTextFile('Hamza-backup.json',store.exportBackupJson({...pref,subtitleStyle:pref.style}),'application/json');
    if(!result?.canceled)notice(result?.saved?tr('حُفظت النسخة','Backup saved'):tr('تعذّر الحفظ','Save failed'));
  });
  row(box,'upload',tr('استعادة نسخة احتياطية','Restore backup'),async()=>{
    const text=await textFile();if(!text)return;
    confirmAction(tr('استبدال البيانات الحالية بالنسخة؟','Replace current data with the backup?'),()=>{
      const r=store.importBackupJson(text);if(!r.ok){message();return}
      for(const k of ['skin','lang','theme'])if(r.prefs?.[k])pref[k]=r.prefs[k];
      if(r.prefs?.subtitleStyle)pref.style=r.prefs.subtitleStyle;
      remember();native.pause();s.playing=false;s.ready=false;native.release();location.reload();
    });
  });
  if(pref.advanced)row(box,'history',tr('التراجع عن آخر استعادة','Undo last restore'),()=>confirmAction(tr('استرجاع البيانات السابقة؟','Undo last restore?'),()=>{
    if(store.rollbackLastRestore().ok){native.pause();s.playing=false;s.ready=false;native.release();location.reload()}else message();
  }));
}
async function about(box){
  el('h3',box,'','همزة · '+(await api?.getAppVersion()||''));
  row(box,'rotate',tr('التحقق من التحديثات','Check for updates'),async()=>{
    const r=await api.checkForUpdates();
    if(r?.status==='available'){
      sheet(tr('تحديث متاح','Update available')+' '+r.version,p=>{
        row(p,'save',tr('تنزيل','Download'),async()=>{
          const d=await api.downloadUpdate();
          if(d?.status!=='downloaded'){message();return}
          row(p,'phone',tr('تثبيت','Install'),async()=>{
            const result=await api.installUpdate();
            if(result?.status!=='installing')notice(tr('راجع إذن التثبيت وحاول ثانية','Check install permission and retry'));
          });
        });
      });
    }else notice(r?.status==='preview'?tr('التحديثات معطّلة في النسخة التجريبية','Updates are disabled in preview builds'):
      r?.status==='not-available'?tr('لا يوجد تحديث','Up to date'):tr('تعذّر التحقق','Check failed'));
  });
}
export function settingsPage(box,themes,open){
  select(box,'',[[false,tr('الأساسية','Basic')],[true,tr('المتقدمة','Advanced')]],pref.advanced,v=>change('advanced',v));
  const add=(icon,a,b,fn)=>row(box,icon,tr(a,b),()=>sheet(tr(a,b),fn));
  add('play','التشغيل','Playback',playback);
  add('volume','الصوت','Audio',audio);
  add('video','الفيديو','Video',aspect);
  add('cc','الترجمة','Subtitles',subtitles);
  row(box,'theme',tr('الثيمات','Themes'),themes);
  add('eq','المظهر والحركة','Appearance',appearance);
  add('queue','تخصيص شريط التشغيل','Customize controls',layouts);
  if(pref.advanced){
    row(box,'library',tr('إضافة وسائط','Add media'),open);
    if(s.current)row(box,'cast',tr('البث إلى شاشة','Cast'),()=>run('cast'));
  }
  add('save','البيانات والخصوصية','Data and privacy',data);
  add('info','عن همزة والتحديثات','About and updates',about);
  select(box,tr('اللغة','Language'),[['ar','العربية'],['en','English']],pref.lang,v=>change('lang',v));
}
let sleepTimer=0,sleepAt=0,timed=null;
on('time',()=>{
  if(!timed||!timed.box.isConnected||timed.key!==s.current?.key)return;
  const i=atTime(timed.lines,s.position,'time');
  if(i===timed.index)return;
  timed.index=i;
  timed.box.querySelector('.current')?.classList.remove('current');
  const line=timed.box.children[i];
  if(line){line.classList.add('current');line.scrollIntoView({block:'center',behavior:pref.quiet?'instant':'smooth'})}
});
function lyrics(box){
  const key=s.current.key,old=readLyrics(localStorage)[key]||{lyrics:'',translation:''};
  function edit(host){
    const a=el('textarea',host,'field'),b=el('textarea',host,'field');
    a.value=old.lyrics;b.value=old.translation;
    a.placeholder=tr('الصق الكلمات أو نص LRC','Paste lyrics or LRC');b.placeholder=tr('الترجمة الاختيارية','Optional translation');
    for(const n of [a,b]){n.dir='auto';n.maxLength=200000;n.setAttribute('aria-label',n.placeholder)}
    row(host,'folder',tr('استيراد ملف نصّي','Import text file'),async()=>{const text=await textFile();if(text)a.value=text.slice(0,200000)});
    button(host,'check',tr('حفظ','Save'),()=>{
      putLyrics(localStorage,key,{lyrics:a.value,translation:b.value});dismiss();
    },'primary');
  }
  row(box,'edit',tr('تحرير الكلمات والترجمة','Edit lyrics and translation'),()=>sheet(tr('الكلمات','Lyrics'),edit));
  const parsed=parseLyricsText(old.lyrics),translations=parseLyricsText(old.translation);
  const content=el('div',box,'verses');
  if(!parsed.lines.length)el('p',content,'hint',tr('أضف نصًا أو كلمات بتوقيت LRC.','Add text or timed LRC lyrics.'));
  for(const [i,l] of parsed.lines.entries()){
    const line=parsed.timed?button(content,null,l.text,()=>seek(l.time),'line'):el('p',content,'line',l.text);
    line.dir='auto';if(translations.lines[i])el('small',line,'',translations.lines[i].text).dir='auto';
  }
  timed=parsed.timed?{key,box:content,lines:parsed.lines,index:-2}:null;emit('time');
}
function cast(box){
  row(box,'cast',tr('البحث عن شاشة على الشبكة','Find a DLNA screen'),async()=>{
    const devices=await api.castDiscoverDevices();
    if(!devices?.length){notice(tr('لم نجد شاشة على الشبكة','No screens found'));return}
    sheet(tr('اختر شاشة','Choose a screen'),host=>{
      for(const d of devices)row(host,'cast',d.name,async()=>{
        const t=s.current;
        const link=await api.castStartServer(t.fullPath,displayName(t));
        try{
          const result=await api.castToDlna(d.controlUrl,link.mediaUrl,displayName(t),t.kind==='audio'?'audio/mpeg':'video/mp4');
          if(!result?.ok)throw Error();
          native.pause();dismiss();
        }catch{api.castStopServer();notice(tr('تعذّر البث','Cast failed'))}
      });
    });
  });
  row(box,'close',tr('إيقاف البث','Stop casting'),()=>{api.castStopServer();closeAll()});
}
export function run(k,t=s.current){
  if(k==='shuffle'){state.shuffle=!state.shuffle;save();emit('controls');return}
  if(k==='repeat'){
    state.repeatMode=({off:'all',all:'one',one:'off'})[state.repeatMode];save();emit('controls');
    notice(({off:tr('بدون تكرار','Repeat off'),all:tr('تكرار الكل','Repeat all'),one:tr('تكرار المقطع','Repeat one')})[state.repeatMode]);return;
  }
  if(k==='pip'){closeAll();api.enterPictureInPicture().then(ok=>{if(!ok)notice(tr('غير مدعوم','Unavailable'))});return}
  if(k==='ab'){
    if(s.ab.length===2)s.ab=[];
    else if(!s.ab.length||s.position>s.ab[0]+.2)s.ab.push(s.position);
    else{notice(tr('اختر نهاية بعد البداية','End must follow start'));return}
    native.setAbLoop(s.ab[0]??-1,s.ab[1]??-1);closeAll();emit('controls');
    notice(s.ab.length?'A '+s.ab.map(clock).join('  B '):tr('أُلغي التكرار','Loop cleared'));return;
  }
  const actions={
    speed:['clock','السرعة','Speed',box=>select(box,'',speedList,s.rate,v=>{s.rate=v;native.setRate(v);emit('controls');closeAll()})],
    eq:['eq','معادل الصوت','Equalizer',equalizer],lyrics:['lyrics','الكلمات','Lyrics',lyrics],cc:['cc','الترجمة','Subtitles',subtitles],
    video:['video','الفيديو','Video',aspect],audio:['volume','الصوت والمسارات','Audio and tracks',audio],
    ab:['repeat',s.ab.length===2?'إلغاء التكرار':s.ab.length?'تحديد نهاية الجزء':'تحديد بداية الجزء','A–B loop'],
    pip:['pip','صورة داخل صورة','Picture in picture'],cast:['cast','البث إلى شاشة','Cast',cast],
    mark:['mark','العلامات','Bookmarks',box=>{
      const key=t.key,marks=state.bookmarksByKey[key]??=[];
      row(box,'add',tr('علامة عند ','Bookmark at ')+clock(s.position),()=>{
        const n=Math.floor(s.position);if(!marks.includes(n))marks.push(n);marks.sort((a,b)=>a-b);save();dismiss();
      });
      for(const n of marks){
        const r=el('div',box,'item');
        row(r,'play',clock(n),()=>{seek(n);closeAll()});
        button(r,'delete',tr('حذف','Delete'),()=>{marks.splice(marks.indexOf(n),1);save();r.remove()});
      }
    }],
    sleep:['clock','مؤقت النوم','Sleep timer',box=>{
      if(sleepAt>0)el('p',box,'hint',clock((sleepAt-Date.now())/1000));
      for(const n of [15,30,45,60,90,0])row(box,'clock',n?n+tr(' دقيقة',' minutes'):tr('إلغاء','Cancel'),()=>{
        clearTimeout(sleepTimer);sleepAt=n?Date.now()+n*60000:0;
        if(n)sleepTimer=setTimeout(()=>{native.pause();sleepAt=0},n*60000);closeAll();
      });
    }],
    info:['info','تفاصيل الملف','File details',box=>{
      for(const line of [t.name,t.artist,t.album,t.codec,t.size?Math.round(t.size/1024)+' KB':'',
        s.current===t&&s.width?s.width+' × '+s.height:'',clock(s.current===t?s.duration:t.duration),t.fullPath]){
        if(line)el('p',box,'detail',line).dir='auto';
      }
    }]
  };
  if(k==='more'){
    sheet(displayName(t),box=>{
      slider(box,tr('الصوت','Volume'),Math.round(s.volume*100),0,100,1,v=>setVolume(v/100),'%');
      for(const [id,[icon,ar,en]] of Object.entries(actions)){
        if(['cc','video','pip'].includes(id)&&t.kind!=='video')continue;
        row(box,icon,tr(ar,en),()=>run(id));
      }
      row(box,'close',tr('إيقاف التشغيل','Stop playback'),()=>{closeAll();stop()});
    });return;
  }
  const [,ar,en,fn]=actions[k];sheet(tr(ar,en),fn);
}
