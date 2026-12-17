import assert from 'node:assert/strict';
import {beginPlayback,recoverPlayback,stopConversion} from '../app/js/player/playback.js';
import {createLyricsPanel} from '../app/js/modules/lyrics-panel.js';
let calls=[],release;
globalThis.window={__TAURI__:{core:{invoke:async(cmd,params)=>{calls.push([cmd,params]);return cmd==='player_cancel'?'':new Promise(r=>release=r)}}}};
globalThis.document={documentElement:{lang:'ar'}};
const p=Object.assign(new EventTarget(),{src:'orig',paused:false,pause(){this.paused=true;this.dispatchEvent(new Event('pause'))},async play(){this.paused=false},load(){}}), t={kind:'audio',fullPath:'a.mp3'};
beginPlayback(t,p,'orig',true,0,()=>t,()=>{});p.dispatchEvent(new Event('playing'));p.pause();let job=recoverPlayback(t);release('converted');await job;assert.equal(p.paused,true);
const next={kind:'audio',fullPath:'b.mp3'};p.src='B';
beginPlayback(next,p,'B',true,0,()=>next,()=>{});job=recoverPlayback(next);stopConversion();release('bad');await job;
assert.equal(calls.at(-1)[0],'player_cancel');assert.equal(p.src,'B');
console.log('Paused recovery and aborted conversion passed');
class El extends EventTarget{querySelectorAll(){return []}querySelector(){}setAttribute(){}replaceChildren(){}append(){}click(){this.dispatchEvent(new Event('click'))}}
const keys={},getElementById=id=>keys[id]??=new El(),mediaEl=new El(),doc=Object.assign(new El(),{getElementById,createElement:()=>new El()});
let track={name:'A.mp3',key:'A'},resolve;const map=new Map(),messages=[];let fail=false;
const localStorage={getItem:k=>map.get(k),setItem(k,v){if(fail)throw Error('storage');map.set(k,v)}};
globalThis.fetch=()=>new Promise(r=>resolve=r);
createLyricsPanel({confirmAction:async()=>true,document:doc,mediaEl,getTrack:()=>track,window:{localStorage,setTimeout,clearTimeout,confirm:()=>true},notify:v=>messages.push(v)});

keys.lyricsSearchBtn.click();await new Promise(r=>setTimeout(r,0));track={name:'B.mp3',key:'B'};mediaEl.dispatchEvent(new Event('loadstart'));track={name:'A.mp3',key:'A'};mediaEl.dispatchEvent(new Event('loadstart'));resolve({ok:true,json:async()=>[{plainLyrics:'A lyrics'}]});await new Promise(r=>setTimeout(r,5));
assert.equal(map.size,0);keys.lyricsEditor.value='x'.repeat(200000);keys.lyricsSaveBtn.click();
assert.equal(JSON.parse(map.get('hamza_lyrics_v1')).A.lyrics.length,200000);
fail=true;keys.lyricsSaveBtn.click();assert.match(messages.at(-1),/not saved/);
console.log('Lyrics A-B-A, 200k characters and quota messages passed');

import {metrics,picture} from '../app/js/player/captions.js';
import {updateChecks} from '../app/js/player/updates.js';
import {SUBTITLE_STYLE_DEFAULTS as defaults} from '../app/js/modules/subtitle-style.js';
const base={...defaults,borderWidth:2};
for(const h of [360,720,1080,2160,360]){
  const box=picture(h*16/9,h,1920,1080,'contain');
  const values=metrics(base,box.width,box.height);
  assert.equal(values['--sub-size'],28*h/720+'px');
  assert.equal(values['--sub-outline-w'],2*h/720+'px');
  assert.equal(values['--sub-border-w'],2*h/720+'px');
}
assert.equal(picture(1280,960,1920,1080,'contain').height,720);
assert.equal(picture(1280,960,1920,1080,'cover').height,960);
assert.equal(picture(1280,720,1920,1080,'contain',true).width,405);
assert.equal(metrics(base,120,80)['--sub-size'],'12px');
let count=0;
const statuses=[],state={};
const checks=updateChecks({checkForUpdates:async()=>{count++;return {status:'not-available'}}},state,
 e=>statuses.push([e.status,state.updateSilent]),s=>s);
await Promise.all([checks.runStartupUpdateCheck(),checks.runStartupUpdateCheck(),checks.triggerUpdateCheck()]);
assert.equal(count,1);assert.deepEqual(statuses,[['checking',false],['not-available',false]]);
await checks.triggerUpdateCheck();assert.equal(count,2);
await checks.runStartupUpdateCheck();assert.equal(count,2);
for(const status of ['available','error']){
  const fresh=updateChecks({checkForUpdates:async()=>{if(status==='error')throw Error();return {status}}},
    state,e=>statuses.push([e.status,state.updateSilent]),s=>s);
  await fresh.runStartupUpdateCheck();assert.deepEqual(statuses.at(-1),[status,true]);
}
console.log('Subtitle scaling, letterboxing, rotation and startup/manual updates passed');
