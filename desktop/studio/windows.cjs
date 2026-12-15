// Windows-only hooks. The shared Android source tree is never rewritten.
module.exports=function windows(edit,fs){
  const file='app/js/app/player-app.js';
  edit(file,[
    ['async function saveCurrentQueueToLibrary(customName) {',`async function keepPlaylistFiles(paths){
        if(!desktopBridge||!paths.length)return;
        const core=(window.__TAURI__||window.parent.__TAURI__)?.core;
        if(!core)return;
        try{
          for(let i=0;i<paths.length;i+=900){
            if(await core.invoke('studio_save_access',{paths:paths.slice(i,i+900)})===false){
              showInfo(state.lang==='ar'?'قد تحتاج لاختيار المجلد مرة أخرى. راجع أذونات القوائم في إعدادات الخصوصية.':'You may need to locate the folder again. Check saved playlist access in Privacy.');
              return;
            }
          }
        }catch(e){
          errorHandler.log('savedPlaylist.permissions',e);
          showInfo(state.lang==='ar'?'تعذر حفظ إذن فتح ملفات القائمة.':'Could not remember file access for this playlist.');
        }
      }
      $&`],
    ["showNotice(t('savedUpdatedNotice', { name, n: tracks.length }));","$&\n        await keepPlaylistFiles(nativeFilePaths);"],
    ['pl.trackKeys = tracks.map((tr) => tr.key);',`const oldPaths=new Set(pl.nativeFilePaths||[]);
        const added=paths.filter(p=>!oldPaths.has(p));
        if(added.length)void keepPlaylistFiles(added);
        $&`],
    [/function normalizeFsPath\(p\) \{[\s\S]*?\n      \}/,'function normalizeFsPath(p){ return pathKey(p); }'],
    ["if (state.sortMode === 'custom') {\n                applyTracksSnapshotToSavedEntry(pl, state.allTracks);","if (state.sortMode === 'custom' && state.incompleteList!==pl.id) {\n                applyTracksSnapshotToSavedEntry(pl, state.allTracks);"],
    [/if \(desktopBridge && exactFilePaths\.length > 0\) \{[\s\S]*?(?=\/\/ 2\. PRIORITY 2)/,`if(desktopBridge && (exactFilePaths.length || (!pl.nativeFolderPath && pl.trackMeta?.length))){
          try{
            const {rows,missing}=await resolveSaved(pl,desktopBridge,async n=>seq===savedPlaylistOpenSeq&&await ask(state.lang==='ar'?
              'عدد الملفات غير المتاحة '+n+'. هل تختار مجلداً لإعادة ربط الملفات؟':'Unavailable files: '+n+'. Locate their folder?',state.lang==='ar'?'اختيار المجلد':'Locate folder'));
            if(seq!==savedPlaylistOpenSeq)return;
            if(!rows.length){showInfo(t('savedFilesMissing',{name:pl.name}));return}
            const {tracks,subMap}=buildTracksFromElectronEntries(rows,{preserveOrder:true});
            // Persist successfully relinked items even when other drives are offline.
            await keepPlaylistFiles(rows.map(row=>row.fullPath));
            if(seq!==savedPlaylistOpenSeq)return;
            if(rows.some(row=>pathKey(pl.trackMeta?.[row.savedIndex]?.fullPath||exactFilePaths[row.savedIndex])!==pathKey(row.fullPath))){
              storageManager.update(latest=>{
                const saved=latest.savedPlaylists?.find(p=>p.id===pl.id);
                if(!saved)return latest;
                const paths=[...(saved.nativeFilePaths||[])];
                const meta=saved.trackMeta||[];
                if(Math.max(paths.length,meta.length)!==rows.length+missing)return latest;
                for(const row of rows){
                  const index=row.savedIndex;
                  const previous=meta[index];
                  if(pathKey(paths[index]||previous?.fullPath)!==pathKey(exactFilePaths[index]||pl.trackMeta?.[index]?.fullPath))continue;
                  paths[index]=row.fullPath;
                  if(previous&&pathKey(previous.fullPath)!==pathKey(row.fullPath)){
                    previous.fullPath=row.fullPath;
                    previous.fileUrl=row.fileUrl;
                    previous.folderPath=row.folderPath;
                  }
                }
                saved.nativeFilePaths=paths.map((path,i)=>path||meta[i]?.fullPath).filter(Boolean);
                return latest;
              });
            }
            const used=new Set();
            for(const item of tracks){
              if(item.savedKey&&!used.has(item.savedKey))item.key=item.savedKey;
              used.add(item.key);
            }
            const named=tracks.filter(x=>x.name===targetTrackName);
            const match=tracks.find(x=>x.key===targetTrackKey)||(named.length===1?named[0]:null);
            state.sortMode='custom';updateSortButtonUI();
            state.incompleteList=missing?pl.id:null;
            state.activeSavedPlaylistId=pl.id;state.playlistMode='all';updateModeTabsUI();
            await applyLoadedTracks(tracks,subMap,pl.name,'electron',{
              restoreSavedPosition:false,autoPlay:true,keepActiveSavedPlaylist:true,
              preferredKey:match?.key,startTime:match?targetTime:0
            });
            if(seq!==savedPlaylistOpenSeq)return;
            switchSidebarTab('queue');renderSavedPlaylists();
            if(missing)showInfo(state.lang==='ar'?'ملفات غير متاحة مؤقتاً: '+missing+'. القائمة محفوظة بالكامل.':missing+' files unavailable. The saved list is intact.');
          }catch(e){
            errorHandler.log('savedPlaylist.reopen',e);
            showInfo(state.lang==='ar'?'تعذّر فتح القائمة. تأكد من اتصال القرص وإتاحة الملفات.':'Unable to reopen the playlist. Check the drive and file access.');
          }
          return;
        }

        `],
    ["const first = getModeQueue()[0] || tracks[0];\n          const explicitStart", "const first = tracks.find(x=>x.key===options.preferredKey) || getModeQueue()[0] || tracks[0];\n          const explicitStart"],
    ['fullscreenHost.append(lyricsToggle, lyricsDialog);','fullscreenHost.append(lyricsDialog);'],
    ['if (fullscreenHost) {\n          if (lyricsOverlayHost', "if (fullscreenHost) {\n          if(!document.documentElement.classList.contains('allowFsLyrics')&&!lyricsDialog.hidden)document.getElementById('lyricsCloseBtn').click();\n          if (lyricsOverlayHost"],
  ]);
  fs.appendFileSync(file,"\nimport {pathKey,resolveSaved} from '../../restore.js';\n");
  edit('src-tauri/src/lib.rs',[
    ['for raw in &initial_files {','studio::remember(initial_files.iter().map(String::as_str).collect());\n        $&'],
    ['for raw in &files {\n                let p = Path::new(raw);','studio::remember(files.iter().map(String::as_str).collect());\n            $&']
  ]);
};
module.exports.ui=function ui(edit){
  edit('app/js/app/player-app.js',[
    ["'aria-label', playing ? 'Pause' : 'Play'", "'aria-label', state.lang==='ar'?(playing?'إيقاف مؤقت':'تشغيل'):(playing?'Pause':'Play')"],
    ["'aria-label', isStarred ? 'Unstar track' : 'Star track'", "'aria-label', state.lang==='ar'?(isStarred?'إزالة من المفضلة':'إضافة إلى المفضلة'):(isStarred?'Unstar track':'Star track')"],
    ['`Remove bookmark at ${formatTime(sec)}`',"(state.lang==='ar'?'حذف العلامة عند ':'Remove bookmark at ')+formatTime(sec)"],
    ["showNotice(`Playback failed: ${err?.message || 'Could not start media'}`, true);","showNotice(state.lang==='ar'?'تعذّر التشغيل. تحقّق من الملف ومخرج الصوت ثم أعد المحاولة.':'Playback failed. Check the file and audio output, then retry.',true);"],
    [/دي نسخة معاينة[^']+/, 'نسخة معاينة مستقلة. التحديثات التلقائية معطّلة.']
  ]);
  edit('app/js/modules/lyrics-panel.js',[
    ['جِب الكلمات','البحث عن الكلمات'],['بيدوّر على الكلمات','جارٍ البحث عن الكلمات'],['الكلمات اتلاقت.','تم العثور على الكلمات.'],
    ['مفيش كلمات اتلاقت. هفتح بحث في المتصفح.','لم نعثر على كلمات مطابقة.'],
    ["notify('Lyrics file is too large (200 KB max).')","notify(lang()==='ar'?'اختر ملف كلمات أصغر من 200 كيلوبايت.':'Choose a lyrics file up to 200 KB.')"],
    ["notify('Could not read this lyrics file.')","notify(lang()==='ar'?'تعذّرت قراءة الكلمات. اختر ملف TXT أو LRC.':'Cannot read lyrics. Choose a TXT or LRC file.')"]
  ]);
}
