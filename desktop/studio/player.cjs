// Isolate the Studio playback and updater policies from the shared player.
module.exports=(edit,fs)=>{
  const entry='app/js/app/player-app.js';
  fs.copyFileSync('studio/captions.js','app/captions.js');
  fs.appendFileSync(entry,`
import {ask,dualAction} from '../../overlays.js';
import {updateChecks} from '../../updates.js';
import {styleCaptions,watchCaptions} from '../../captions.js';
`);
  edit(entry,[
    [/openFolderWithPersistence\(false\)/g,'openFolderWithPersistence(true)'],
    ['openFolderWithPersistence(autoPlayOnLoad = false)','openFolderWithPersistence(autoPlayOnLoad = true)'],
    [/restoreSavedPosition: true, autoPlay: false/g,'restoreSavedPosition: true, autoPlay: true'],
    [/autoPlay: false,(?=\s*keepActiveSavedPlaylist: true)/g,'autoPlay: true,'],
    ['const shouldPlay = state.resumeAutoPlayPending;', 'const shouldPlay = true;'],
    ['const autoPlayLoaded = state.splitAutoPlayNext === true;', 'const autoPlayLoaded = !isAppend || state.splitAutoPlayNext === true;'],
    ["el.subtitleBtn.addEventListener('click', (e) => {","dualAction(el.subtitleBtn,(e)=>{"],
    ["el.subtitleInput.click();\n      });\n\n      el.closeSubtitleModalBtn","el.subtitleInput.click();\n      },openSubtitleStyleModal);\n\n      el.closeSubtitleModalBtn"],
    [/function applySubtitleStyleToDOM\(\)[\s\S]*?(?=function syncSubtitleControlsUI)/,`function applySubtitleStyleToDOM(){
        styleCaptions(el,state.subtitleStyle,hexToRgba);
      }
      watchCaptions(el,applySubtitleStyleToDOM);
      `],
    ['clean.toFixed(1)}s','clean.toFixed(2)}s'],
    [/if \(showToast\) \{\n        \}(?=\n      \}\n\n      (?:async function readSubtitleFileSmart|function resetSubtitleOffset))/g,"if(showToast)showInfo(formatSubtitleOffset(state.subtitleOffsetSec));"],
    ['effectiveTime <= c.endTime','effectiveTime < c.endTime'],
    ['const found = new Set(FALLBACK_FONTS);',"const found = new Set([state.subtitleStyle.fontFamily,'El Messiri',...FALLBACK_FONTS]);"],
    ['el.subtitleModal.hidden = false;',"$&\n        updateSubtitleOffsetUI();applySubtitleStyleToDOM();"],
    ['updateSubtitleStyle({ ...SUBTITLE_STYLE_DEFAULTS }, true, true);',"el.subFontSearchInput.value=''; resetSubtitleOffset(false); $&"],
    ['el.subFontSizeVal.textContent = `${s.fontSize}px`;','el.subFontSizeVal.textContent = `${s.fontSize} / 720p`;'],
    ['await desktopBridge.downloadUpdate();',`state.updateState='downloading';
            try {
              if(!await desktopBridge.downloadUpdate() && state.updateState==='downloading'){
                handleUpdateStatus({status:'available',version:state.updateOfferedVersion});
              }
            }catch(err){
              handleUpdateStatus({status:'available',version:state.updateOfferedVersion});
              throw err;
            }`],
    ["errorHandler.notify(ErrorCategory.UPDATE, message || t('updateError'));",`if(state.updateState==='downloading'&&state.updateOfferedVersion){
            handleUpdateStatus({status:'available',version:state.updateOfferedVersion});
          }
          $&`],
    [/const UPDATE_LAST_CHECK_KEY[\s\S]*?(?=\/\*\s*=+\s*14C\.)/,`const UPDATE_DISMISSED_KEY='aaz_update_dismissed_ver';
      const UPDATE_AUTO_DELAY_MS=1200;
      function readDismissedUpdateVersion(){
        try{return localStorage.getItem(UPDATE_DISMISSED_KEY)||''}catch{return ''}
      }
      const {runStartupUpdateCheck,triggerUpdateCheck}=updateChecks(desktopBridge,state,handleUpdateStatus,t);

      `]
  ]);
  // Never offer the legacy installer to Studio. Keep checksum, signature
  // and URL verification mandatory before downloading or installing.
  edit('src-tauri/src/lib.rs',[
    [/async fn aaz_check_updates\([\s\S]*?(?=struct AtomicFlagGuard)/,body=>{
      const clean=body.replace(/let _ = app\.emit\([\s\S]*?\n\s*\);/g,'');
      const key=clean.match(/if let Err\(err_msg\) = get_configured_updater_pubkey\(\)[\s\S]*?(?=let url = format!)/)[0];
      const result=clean.replace(key,'').replace('let asset_name = asset',key+'let asset_name = asset')
        .replace(/let selected_asset = assets[\s\S]*?(?=let Some\(asset\) = selected_asset else)/,`let setup = format!("Hamza-Studio-Setup-{remote_ver}.exe");
    let selected_asset = assets.iter().find(|a| {
        a.get("name").and_then(|n| n.as_str()).is_some_and(|name| name.eq_ignore_ascii_case(&setup))
    });
    `).replace('"status": "started"','"status":"available","version":remote_ver,"currentVersion":current_ver');
      if(!result.includes('Hamza-Studio-Setup')||!result.includes('"status":"available"'))throw Error('unexpected updater contract');
      return result;
    }]
  ]);
};
