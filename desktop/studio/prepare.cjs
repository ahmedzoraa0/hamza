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
conf.version='2.0.0';
conf.identifier='com.aaz.player.studio';
conf.productName='Hamza Studio Preview';
delete conf.bundle.fileAssociations;
delete conf.bundle.windows.nsis.installerHooks;
conf.bundle.resources={'../ffmpeg.exe':'ffmpeg.exe','../ffprobe.exe':'ffprobe.exe'};
conf.app.security.csp=conf.app.security.csp.replace('connect-src ', 'connect-src https://lrclib.net ');
fs.writeFileSync('src-tauri/tauri.conf.json',JSON.stringify(conf,null,2));
fs.writeFileSync('src-tauri/src/repo_config.json',JSON.stringify({repo:'',updaterPublicKey:'',preview:true}));
edit('src-tauri/Cargo.toml', [['version = "1.16.0"','version = "2.0.0"'],['tauri = { version = "2", features = []','tauri = { version = "2", features = ["tray-icon"]']]);
fs.copyFileSync('studio/native.rs','src-tauri/src/studio.rs');
edit('src-tauri/src/lib.rs',[
 ['mod taskbar;', 'mod taskbar;\nmod studio;'],
 ['let app_state = AppState::default();','$&\n    studio::restore(&app_state);'],
 ['setup(|app| {','$&\n        studio::setup(app)?;'],
 ['            aaz_get_app_version,','            studio::studio_hide, studio::studio_media,\n$&'],
 ['Some(inspect_path_list(paths))','studio::remember(paths.iter().map(String::as_str).collect());\n        $&'],
 ['authorize_dir_path(&state, Path::new(&res.folder_path));','studio::remember(vec![res.folder_path.as_str()]);\n        $&'],
 ['let _ = win.set_focus();','let _ = win.show(); $&']
]);
edit('app/index.html',[[/<link[^>]+css\/(themes|world|world-line|cursors)\.css[^>]*>/g,''],['Theme Styles (21)','Theme Styles (12)'],['</head>','<link rel="stylesheet" href="./studio.css"></head>']]);
for(const name of ['studio.js','studio.css','worlds.js']) fs.copyFileSync('studio/'+name,'app/'+name);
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
 [/key,\s*name: item.name,\s*displayName: stripExtension\(item.name\),/,'...item, key, name:item.name, displayName: item.title || stripExtension(item.name),'],
 ['size: item.size || null, duration: null','size: item.size || null, duration: item.duration || null'],
 ['displayName: (meta && meta.displayName) ? meta.displayName : found.displayName,','displayName: found.title || meta?.displayName || found.displayName,'],
 [/el\.trackSubpath\.textContent = track\.folderPath[\s\S]*?;/,'el.trackSubpath.textContent = [track.artist,track.album,track.year].filter(Boolean).join(" · ") || track.ext;'],
 ['if (track.folderPath) subParts.push(track.folderPath);','if(track.artist) subParts.unshift(track.artist); if(track.album) subParts.push(track.album);'],
 ['desktopBridge.inspectPaths(paths);','restoreChoices(desktopBridge,paths);'],
 ['desktopBridge.inspectPaths([fullPath]);','restoreChoices(desktopBridge,[fullPath]);'],
 ['desktopBridge.inspectPaths(exactFilePaths)','restoreChoices(desktopBridge,exactFilePaths)'],
 ['desktopBridge.inspectPaths(candidatePaths)','restoreChoices(desktopBridge,candidatePaths)'],
 ['if (await mediaEngine.fallbackAfterElementFailure','if (track.fullPath && await convert(track,el.media,getCurrentTrack,showInfo)) return;\n            $&'],
 [/\(17\)/g,'(12)'],
 [/17 (Styles|curated|شكلاً|عالماً)/g,'12 $1'],
 ['async function handleExternalOpenPaths(paths, options = {}) {', 'state.studioOpen = handleExternalOpenPaths;\n        $&'],
 ['      init();',"      init().then(()=>studio({reopen:state.studioOpen,library:()=>phase3, toggleSidebar, setPlaylistMode,state,getCurrentTrack,showInfo,renderPlaylist,applySkin,loadTrackByKey,openSavedPlaylist,handleResumeLastSession,switchSidebarTab}));"]
]);
fs.appendFileSync('app/js/app/player-app.js',"\nimport {studio,restoreChoices,convert} from '../../studio.js';\n");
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
