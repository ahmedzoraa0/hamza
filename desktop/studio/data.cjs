// Build-time integration with the shared player. Changes stay inside desktop/app.
module.exports=function data(edit,fs){
  fs.copyFileSync('studio/data.js','app/data.js');
  edit('app/js/modules/storage-manager.js',[
    ['export const SCHEMA_VERSION', "import {readLyrics,validateBackup,replaceState,applyCheckpoint} from '../../data.js';\n$&"],
    [/\.slice\(0, (250|5000|60|500)\)/g,''],
    ['return sanitizeState(JSON.parse(v4Raw));','return applyCheckpoint(storage,sanitizeState(JSON.parse(v4Raw)));'],
    ['const payload = {', 'const payload = {\n      lyrics:readLyrics(storage),'],
    ['return JSON.stringify(payload, null, 2);','return JSON.stringify(payload);'],
    ['if (rawText.length > MAX_BACKUP_JSON_BYTES)', 'if (new TextEncoder().encode(rawText).length > MAX_BACKUP_JSON_BYTES)'],
    ['8 * 1024 * 1024; // 8 MB','32 * 1024 * 1024; // 32 MB'],
    ['(8 MB)','(32 MB)'],
    [/    const rawState =[\s\S]*?(?=    let cleanPrefs)/,`    if(!validateBackup(parsed))return {ok:false,error:'Invalid or incomplete backup'};
    const sanitized=migrateStateObject(parsed.state);
    if(!replaceState(storage,STORAGE_KEY,BACKUP_PRE_RESTORE_KEY,sanitized,parsed.lyrics,save))
      return {ok:false,error:'storage'};
    storage.removeItem('studio.resume');

`],
    ['rollbackKey: existingRaw ? BACKUP_PRE_RESTORE_KEY : null','rollbackKey: BACKUP_PRE_RESTORE_KEY'],
    ['const prevState = sanitizeState(JSON.parse(prevRaw));\n      const ok = save(prevState);',`const r=JSON.parse(prevRaw);
      const prevState=sanitizeState(r.studioSnapshot===1?JSON.parse(r.before||'{}'):r);
      const ok=replaceState(storage,STORAGE_KEY,BACKUP_PRE_RESTORE_KEY,prevState,r.studioSnapshot===1?JSON.parse(r.songs||'{}'):undefined,save);
      if(ok)storage.removeItem('studio.resume');`]
  ]);
  edit('app/js/modules/lyrics-panel.js',[
    ['export function createLyricsPanel({ document:', 'export function createLyricsPanel({ confirmAction=ask, document:'],
    ['export function parseLyricsText',"import {ask} from '../../overlays.js';\n$&"],
    ['export function parseLyricsText', "import {putLyrics} from '../../data.js';\n$&"],
    [/  function saveStore\(\) \{[\s\S]*?(?=  function render)/,`  let revision=0;
  function saveStore(){
    try{putLyrics(win.localStorage,currentKey,data);revision++;return true}
    catch{notify(lang()==='ar'?'تعذّر حفظ الكلمات. حرّر مساحة ثم أعد المحاولة.':'Lyrics not saved. Free storage and retry.');return false}
  }
`],
    ['currentKey = key; data =', 'const request=++revision; if(key!==currentKey)els.editorWrap.hidden=true;currentKey = key; data ='],
    ["if (currentKey === key && typeof embedded", "if (revision===request && currentKey === key && typeof embedded"],
    ["activeTab = tab ===", "++revision; els.editorWrap.hidden=true; activeTab = tab ==="],
    ["function edit() {", "function edit() { ++revision;"],
    ["saveStore(); els.editorWrap.hidden", "if(!saveStore())return; els.editorWrap.hidden"],
    ["const owner=currentKey, tab=activeTab; searching", `const owner=currentKey, tab=activeTab, before=revision; if(!await confirmAction(lang()==='ar'?'سيُرسل اسم المقطع والفنان إلى LRCLIB للبحث. هل تريد المتابعة؟':'Send the track title and artist to LRCLIB for lookup?'))return;
    if(before!==revision||owner!==currentKey||tab!==activeTab)return; const request=++revision; searching`],
    ['if(currentKey!==owner || activeTab!==tab)return;', 'if(request!==revision||currentKey!==owner||activeTab!==tab)return;'],
    ["      saveStore();\n      render();", "      if(!saveStore()){edit();return}\n      render();"],
    ["const owner=currentKey,tab=activeTab;", "const request=++revision,owner=currentKey,tab=activeTab;"],
    ["if(owner!==currentKey||tab!==activeTab)return;", "if(request!==revision||owner!==currentKey||tab!==activeTab)return;"],
    ["saveStore(); render();", "if(!saveStore()){edit();return} render();"],
    ["    openBrowserSearch(track);", "    if(await confirmAction(lang()==='ar'?'هل تريد البحث في المتصفح باستخدام اسم المقطع والفنان؟':'Search in your browser with the title and artist?'))openBrowserSearch(track);"],
  ]);
  edit('app/js/app/player-app.js',[
    ['import { createLyricsPanel }',"import {checkpoint} from '../../data.js';\n$&"],
    ['if (persistedNativeTrackPaths.length >= 500) break;',''],
    ['const AUTOSAVE_INTERVAL_MS = 2000;', 'const AUTOSAVE_INTERVAL_MS = 2000; let checkpointWarned=false;'],
    ['state.autosaveTimer = window.setInterval(() => {\n          if (!el.media.paused && !el.media.ended && state.currentKey) {\n            persistPlaybackState();',`state.autosaveTimer = window.setInterval(() => {
          if (!el.media.paused && !el.media.ended && state.currentKey) {
            try{checkpoint(localStorage,state.currentKey,el.media.currentTime,el.media.duration);checkpointWarned=false}
            catch{if(!checkpointWarned)showNotice(state.lang==='ar'?'تعذّر حفظ موضع التشغيل. حرّر مساحة.':'Resume point not saved. Free storage.',true);checkpointWarned=true}`],
    ["const source = latestList.length > 0 ? latestList : state.savedPlaylists;", "const source = latestList.slice();"],
    ["state.savedPlaylists = source;","if(!StateStore.saveSavedPlaylists(source))return; state.savedPlaylists = source;"],
    ["await HandleStore.deleteHandle(playlistId);\n        StateStore.saveSavedPlaylists(state.savedPlaylists);", "await HandleStore.deleteHandle(playlistId);"],
    ["state.lastDeletedSavedPlUndo = null;\n        const latestList", "const latestList"],
    ["state.savedPlaylists = list;\n        StateStore.saveSavedPlaylists(state.savedPlaylists);\n        renderSavedPlaylists();\n        updateSidebarCounts();\n        showNotice(t('savedRestoredNotice'", "if(!StateStore.saveSavedPlaylists(list))return;state.lastDeletedSavedPlUndo=null;state.savedPlaylists=list;renderSavedPlaylists();updateSidebarCounts();showNotice(t('savedRestoredNotice'"],
    ['pl.name = cleanName;\n        pl.updatedAt = Date.now();','pl.name = cleanName;\n        pl.updatedAt = Date.now();\n        if(!StateStore.saveSavedPlaylists(list))return;'],
    ["StateStore.saveSavedPlaylists(state.savedPlaylists);\n        renderSavedPlaylists();\n        showNotice(t('savedRenamedNotice'", "renderSavedPlaylists();\n        showNotice(t('savedRenamedNotice'"],
    ["errorHandler.log('storage.persistPlaybackState'", "if(!checkpointWarned)showNotice(state.lang==='ar'?'تعذّر حفظ الجلسة. حرّر مساحة.':'Session not saved. Free storage.',true);checkpointWarned=true;\n          $&"]
  ]);
  edit('app/js/ui/phase3-controller.js',[
    [/^/, "import {ask} from '../../overlays.js';\n"],
    ['const json = api.storageManager.exportBackupJson({', 'let json;try{json = api.storageManager.exportBackupJson({'],
    ['const fileName = `aaz-player-backup-',"}catch{api.showNotice(api.getLang()==='ar'?'تعذّر تصدير جميع البيانات. تحقّق من التخزين.':'Cannot export all data. Check storage.',true);return}\n        const fileName = `Hamza-Studio-backup-"],
    ['const text = await file.text();\n          const res = api.storageManager.importBackupJson(text);',`if(file.size>32*1024*1024){api.errorHandler.notifyMessage('backupInvalid');return}
          const text=await file.text();
          if(!await ask(api.getLang()==='ar'?'استبدال المكتبة والقوائم والإعدادات ببيانات النسخة الاحتياطية؟':'Replace library, playlists and settings with the backup?'))return;
          const res=api.storageManager.importBackupJson(text);`],
    ["api.errorHandler.notifyMessage('backupInvalid');\n            return;", "if(res.error==='storage')api.showNotice(api.getLang()==='ar'?'لا توجد مساحة كافية لحفظ نسخة الرجوع. حرّر مساحة.':'Not enough storage to restore safely. Free space and retry.',true);else api.errorHandler.notifyMessage('backupInvalid');\n            return;"],
    ["historyManager.clearAll();",`if(window.__TAURI__||window.parent.__TAURI__){
          if(!await ask(api.getLang()==='ar'?'مسح السجل ونسيان أذونات الملفات للجلسة التالية؟':'Clear history and forget saved file access for next session?'))return;
          try{await (window.__TAURI__||window.parent.__TAURI__).core.invoke('studio_privacy',{action:'forget'})}
          catch{api.showNotice(api.getLang()==='ar'?'تعذّر نسيان الأذونات. أعد المحاولة.':'Could not clear permissions. Retry.',true);return}
        }
        historyManager.clearAll();window.dispatchEvent(new Event('studio-history-reset'));
        if(!lastPersistOk)return;`],
    ["dom.historyClearMenuBtn.addEventListener('click', (e) =>", "dom.historyClearMenuBtn.addEventListener('click', async (e) =>"],
    ['now - uiState.lastHistoryPersistAt < 4000','now - uiState.lastHistoryPersistAt < 30000']
  ]);
};
