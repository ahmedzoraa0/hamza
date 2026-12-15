// Run in a disposable Windows build checkout after npm install.
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.resolve(__dirname,'..'));
function edit(file, changes) {
  let s=fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
  for(const [a,b] of changes){
    if (typeof a==="string" ? !s.includes(a) : !s.match(a)) throw Error(file+' missing '+a);
    s=s.replace(a,b);
  }
  fs.writeFileSync(file,s);
}
const conf=require('../src-tauri/tauri.conf.json');
conf.version='2.0.3';
conf.identifier='com.aaz.player.studio';
conf.productName='Hamza Studio Preview';
delete conf.bundle.fileAssociations;
delete conf.bundle.windows.nsis.installerHooks;
conf.bundle.resources={};
for(const entry of fs.readdirSync('codecs')){
 if(/^[a-zA-Z0-9_.-]+\.(dll|exe|txt)$/.test(entry))conf.bundle.resources['../codecs/'+entry]='codecs/'+entry;
}
conf.app.security.csp=conf.app.security.csp.replace('connect-src ', 'connect-src https://lrclib.net ');
fs.writeFileSync('src-tauri/tauri.conf.json',JSON.stringify(conf,null,2));
fs.writeFileSync('src-tauri/src/repo_config.json',JSON.stringify({repo:'ahmedzoraa0/hamza',updaterPublicKey:(process.env.AAZ_UPDATER_PUBLIC_KEY||'').trim(),preview:false}));
edit('src-tauri/Cargo.toml', [['version = "1.16.0"','version = "2.0.3"'],['tauri = { version = "2", features = []','tauri = { version = "2", features = ["tray-icon"]']]);
fs.copyFileSync('studio/compat.rs','src-tauri/src/compat.rs');
fs.copyFileSync('studio/native.rs','src-tauri/src/studio.rs');
edit('src-tauri/src/lib.rs',[
 ['"3gp" => "video/3gpp",', '$&\n        "3g2" => "video/3gpp2",'],
 ['mod taskbar;', 'mod taskbar;\nmod studio;'],
 ['let app_state = AppState::default();','$&\n    studio::restore(&app_state);'],
 ['setup(|app| {','$&\n        studio::setup(app)?;'],
 ['            aaz_get_app_version,','            studio::studio_chunk, studio::studio_retire, studio::studio_cancel, studio::studio_privacy, studio::studio_save_access, studio::studio_hide, studio::studio_media,\n$&'],
 ['Some(inspect_path_list(paths))','studio::remember(paths.iter().map(String::as_str).collect());\n        $&'],
 ['authorize_dir_path(&state, Path::new(&res.folder_path));','studio::remember(vec![res.folder_path.as_str()]);\n        $&'],
 ['let _ = win.set_focus();','if win.show().is_ok() { studio::restored(app,win.label()); } $&']
]);
edit('app/index.html',[
 [/همزة v1\.16\.0/g,'همزة v'+conf.version],
 ['<span class="settings-label" data-i18n="cmdCheckUpdates">Check for Updates...</span>','<span class="settings-label">Hamza Studio</span>'],
 [/<link[^>]+css\/(themes|world|world-line|cursors)\.css[^>]*>/g,''],['Theme Styles (21)','Theme Styles (11)'],['</head>','<link rel="stylesheet" href="./studio.css"><link rel="stylesheet" href="./materials.css"><link rel="stylesheet" href="./layout.css"></head>']]);
for(const name of ['studio.js','overlays.js','updates.js','interface.js','studio.css','worlds.js','playback.js','scenes.js','theme-visualizer.js','materials.css','restore.js','preferences.js','controls.js','layout.css','commands.js','ambient.js']) fs.copyFileSync('studio/'+name,'app/'+name);
for(const font of ['ibm-plex-sans-arabic','alexandria','readex-pro','noto-naskh-arabic']){
 const dir='node_modules/@fontsource/'+font;
 const file=font+'-arabic-400-normal.woff2';
 fs.copyFileSync(dir+'/files/'+file,'app/fonts/'+file);
 fs.copyFileSync(dir+'/LICENSE','app/fonts/'+font+'.txt');
 fs.appendFileSync('app/studio.css','\n@font-face{font-family:'+font+';src:url(./fonts/'+file+');font-display:swap}');
}

edit('app/js/modules/themes-catalog.js',[[/export const SKINS = Object.freeze\(\[[\s\S]*?\n\]\);/,"export { worlds as SKINS } from '../../worlds.js';\nimport { worlds as SKINS } from '../../worlds.js';"]]);
edit('app/js/ui/workspace-shell.js',[

 ['let activeTabId = null;',"$&\n  import('../../studio.js').then(m=>m.shell(()=>tabs.find(t=>t.id===activeTabId)?.iframe.contentWindow));"]
]);
edit('app/js/app/player-app.js',[
 ["vizSpectrum: 'Symmetric Spectrum'", "vizSpectrum: 'Theme spectrum'"],
 ["vizSpectrum: 'طيف متماثل'", "vizSpectrum: 'طيف السمة'"],
 [/key,\s*name: item.name,\s*displayName: stripExtension\(item.name\),/,'...item, key, name:item.name, displayName: item.title || stripExtension(item.name),'],
 ['size: item.size || null, duration: null','size: item.size || null, duration: item.duration || null'],
 ["if (['video', 'audio'].includes(saved.videoDisplayMode)) state.videoDisplayMode = saved.videoDisplayMode;", "state.videoDisplayMode = 'video';"],
 [/state\.currentKey = '';/g, "stopConversion(); $&"],
 ['state.currentKey = track.key;', "$&\n          if(track.kind==='video')state.videoDisplayMode='video';\n          el.resumeBanner.hidden=true;\n          srcUrl=beginPlayback(track,el.media,srcUrl,autoPlay,startTime,getCurrentTrack,showInfo);"],
 ['function refreshResumeBanner() {', "let resumeOffered=false;\n      function refreshResumeBanner(initial=false) {\n        if(state.currentKey || state.allTracks.length){el.resumeBanner.hidden=true;return}\n        if(!initial||resumeOffered)return;\n        resumeOffered=true;"],
 ['if (IS_INITIAL_TAB || !IS_TAB_FRAME) {\n          refreshResumeBanner();', 'refreshResumeBanner(true);\n        if (IS_INITIAL_TAB || !IS_TAB_FRAME) {'],
 [/el\.dismissResumeBtn\.addEventListener\('click', async \(\) => \{[\s\S]*?el\.resumeBanner\.hidden = true;\s*\}\);/, "el.dismissResumeBtn.addEventListener('click',()=>{el.resumeBanner.hidden=true});"],
 ['const delta = isRtl ? (ev.clientX - startX) : (startX - ev.clientX);','const delta = startX - ev.clientX;'],
 ['if (isLibrary && phase3) phase3.renderLibrary();', '$&\n        state.onDrawerChange?.();'],
 ["el.shell.classList.toggle('is-sidebar-hidden', state.sidebarHidden);", '$&\n        state.onDrawerChange?.();'],
 ["el.playlistTitle.textContent = state.folderName || t('currentQueue');", "el.playlistTitle.textContent = state.studioFavorites ? (state.lang==='ar'?'المفضلة':'Favorites') : state.folderName || t('currentQueue');"],
 ["const queue = getModeQueue();\n        const q = state.searchQuery", "const queue = state.studioFavorites ? state.allTracks.filter(t=>state.starredKeys.has(t.key)) : getModeQueue();\n        const q = state.searchQuery"],
 ['if (state.allTracks.length === 0) {\n          lastRenderedVisibleQueue = null;', 'if (!state.studioFavorites && state.allTracks.length === 0) {\n          lastRenderedVisibleQueue = null;'],
 [": state.playlistMode === 'starred'\n              ? 'No starred tracks yet.'",": state.studioFavorites || state.playlistMode === 'starred'\n              ? (state.lang==='ar'?'لا توجد مقاطع في المفضلة بعد. اضغط على النجمة بجوار المقطع لإضافته.':'No favorites yet. Select the star next to a track to add it.')"],
 ['else state.starredKeys.add(trackKey);', '$&\n        if(state.studioFavorites)updatePlaylistHeader();'],
 ['displayName: (meta && meta.displayName) ? meta.displayName : found.displayName,','displayName: found.title || meta?.displayName || found.displayName,'],
 [/el\.trackSubpath\.textContent = track\.folderPath[\s\S]*?;/,'el.trackSubpath.textContent = [track.artist,track.album,track.year].filter(Boolean).join(" · ") || track.ext;'],
 ['if (track.folderPath) subParts.push(track.folderPath);','if(track.artist) subParts.unshift(track.artist); if(track.album) subParts.push(track.album);'],
 ['desktopBridge.inspectPaths(paths);','restoreChoices(desktopBridge,paths);'],
 ['desktopBridge.inspectPaths([fullPath]);','restoreChoices(desktopBridge,[fullPath]);'],
 ['desktopBridge.inspectPaths(exactFilePaths)','restoreChoices(desktopBridge,exactFilePaths)'],
 ['desktopBridge.inspectPaths(candidatePaths)','restoreChoices(desktopBridge,candidatePaths)'],
 ['if (await mediaEngine.fallbackAfterElementFailure','if (track.fullPath && await recoverPlayback(track)) return;\n            $&'],
 [/\(17\)/g,'(11)'],
 [/17 (Styles|curated|شكلاً|عالماً)/g,'11 $1'],
 ['async function handleExternalOpenPaths(paths, options = {}) {', 'state.studioOpen = handleExternalOpenPaths;\n        $&'],
 ['      init();',"      init().then(()=>studio({attachSubtitleVttText,reopen:state.studioOpen,library:()=>phase3, applyTheme,applyLanguage,setVizMode, closeAllMenus, updatePlaylistHeader, toggleSidebar, setPlaylistMode,state,getCurrentTrack,showInfo,renderPlaylist,applySkin,loadTrackByKey,openSavedPlaylist,handleResumeLastSession,switchSidebarTab}));"]
]);
fs.appendFileSync('app/js/app/player-app.js',"\nimport {studio,restoreChoices} from '../../studio.js';\nimport {beginPlayback,recoverPlayback,stopConversion} from '../../playback.js';\n");
edit('app/js/modules/lyrics-panel.js',[
 ['searching = true;', 'const owner=currentKey, tab=activeTab; $&'],
 ['if (found && found.text)', 'if(currentKey!==owner || activeTab!==tab)return;\n    $&'],
 ["toggle.addEventListener('click', open);","toggle.addEventListener('click', () => panel.hidden ? open() : close());"],
 ['try { data[activeTab] = (await file.text()).slice(0, 200000);','const owner=currentKey,tab=activeTab; try { const value=await file.text(); if(owner!==currentKey||tab!==activeTab)return; data[tab]=value.slice(0,200000);']
]);

edit('app/js/ui/phase3-controller.js',[
 ['const rowHeight = 60;', 'const grid = dom.libList.classList.contains("studioGridView"); const rowHeight = grid ? 88 : 60;'],
 ['? getVirtualRange(items.length, safeScrollTop, dom.libList.clientHeight, rowHeight, 8)','? grid ? gridRange(items.length,safeScrollTop,dom.libList.clientHeight) : getVirtualRange(items.length, safeScrollTop, dom.libList.clientHeight, rowHeight, 8)'],
 ['const range = getVirtualRange(libraryVirtualItemCount,','const range = dom.libList.classList.contains("studioGridView") ? gridRange(libraryVirtualItemCount, dom.libList.scrollTop,dom.libList.clientHeight) : getVirtualRange(libraryVirtualItemCount,']
]);
fs.appendFileSync('app/js/ui/phase3-controller.js',"\nfunction gridRange(count,top,height){const r=getVirtualRange(Math.ceil(count/2),top,height,176,4);return {...r,start:r.start*2,end:Math.min(count,r.end*2)}}\n");

edit('app/js/modules/visualizer.js',[['drawSpectrum(c);','drawThemeSpectrum(c);']]);
fs.appendFileSync('app/js/modules/visualizer.js',"\nimport {drawThemeSpectrum} from '../../theme-visualizer.js';\n");

edit('app/js/ui/phase3-controller.js',[[/Playback Settings/g,'Settings'],[/إعدادات التشغيل/g,'الإعدادات']]);
require('./windows.cjs')(edit,fs);
require('./windows.cjs').ui(edit);

for(const script of ['arabic','latin'])for(const weight of [400,700]){
 const face='el-messiri-'+script+'-'+weight+'-normal.woff2';
 fs.copyFileSync('node_modules/@fontsource/el-messiri/files/'+face,'app/fonts/'+face);
 fs.appendFileSync('app/layout.css','\n@font-face{font-family:"El Messiri";src:url(./fonts/'+face+');font-weight:'+weight+';unicode-range:'+(script==='latin'?'U+0000-024F,U+1E00-1EFF,U+2000-206F':'U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF')+';font-display:swap}');
}
fs.copyFileSync('node_modules/@fontsource/el-messiri/LICENSE','app/fonts/el-messiri.txt');
require('./data.cjs')(edit,fs);
require('./player.cjs')(edit,fs);
