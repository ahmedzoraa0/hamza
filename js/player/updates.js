// Keep the response in the originating tab. Progress events remain global.
export function updateChecks(bridge,state,report,t){
  let pending,checked=false;
  function check(silent){
    if(silent&&checked)return pending;
    checked=true;
    if(['downloading','downloaded'].includes(state.updateState))return;
    if(!silent){state.updateSilent=false;report({status:'checking'})}
    if(pending)return pending;
    state.updateSilent=silent;
    pending=Promise.resolve().then(()=>bridge?.checkForUpdates?.()).then(result=>{
      if(!['not-available','available','error'].includes(result?.status))throw Error();
      report(result);
    }).catch(()=>report({status:'error',message:t('updateError')}))
      .finally(()=>{pending=null;state.updateSilent=false});
    return pending;
  }
  return {runStartupUpdateCheck:()=>check(true),triggerUpdateCheck:()=>check(false)};
}
