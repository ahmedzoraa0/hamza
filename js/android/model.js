import {buildCanonicalTrackKey} from '../modules/track-identity.js';
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const rates=[.5,.75,1,1.25,1.5,1.75,2];
export const presets={
  Essential:[], Standard:['lyrics','speed','queue'],Professional:['lyrics','speed','eq','mark','ab','queue','sleep','info'],
  Cinema:['cc','speed','pip','full'],Music:['lyrics','eq','sleep','queue'],Study:['ab','mark','speed','lyrics']
};
export const displayName=t=>t.title||t.name.replace(/\.[^./]+$/,'');
export function clock(s){
  const n=Math.floor(Math.max(0,s||0)),h=Math.floor(n/3600);
  return (h?h+':':'')+String(Math.floor(n/60)%60).padStart(h?2:1,'0')+':'+String(n%60).padStart(2,'0');
}
export function items(entries){
  const result=new Map();
  for(const t of entries||[]){
    if(!t?.name||!['audio','video'].includes(t.kind)||!/^content:\/\/[^/]+\//.test(t.fullPath))continue;
    const key=buildCanonicalTrackKey(t);
    if(!result.has(key))result.set(key,{...t,key,fileUrl:undefined});
  }
  return [...result.values()];
}
export function resume(s,t){
  const p=s.progressByKey[t.key],time=Number(p?.time??p??0);
  return s.playbackSettings.resumePreviousPosition && time>2 && (!p?.duration||time<p.duration-2)?time:0;
}
export function nextIndex(i,n,delta,repeat,shuffle,ended=false,random=Math.random){
  if(!n)return -1;
  if(ended&&repeat==='one')return i;
  if(shuffle&&n>1)return (i+1+Math.floor(random()*(n-1)))%n;
  if(ended&&repeat==='off'&&i+delta>=n)return -1;
  return (i+delta+n)%n;
}
export function picture(box,w,h,aspect,zoom=1,dx=0,dy=0){
  const [a,b]=aspect.split(':').map(Number);
  const ratio=aspect==='fill'?box.width/box.height:(a/b||w/h||16/9);
  const width=Math.min(box.width,box.height*ratio)*zoom,height=width/ratio;
  const limitX=Math.max(0,(width-box.width)/2),limitY=Math.max(0,(height-box.height)/2);
  return {x:box.x+(box.width-width)/2+clamp(dx,-limitX,limitX),
    y:box.y+(box.height-height)/2+clamp(dy,-limitY,limitY),width,height};
}
function seconds(code){
  return code.replace(',','.').split(':').reduce((acc,n)=>acc*60+Number(n),0);
}
export function parseCues(input){
  const cues=[];
  for(const block of input.replace(/\r/g,'').split(/\n\s*\n/)){
    const lines=block.split('\n'),i=lines.findIndex(l=>l.includes('-->'));
    if(i<0)continue;
    const m=lines[i].match(/([\d:]+[.,]\d+)\s*-->\s*([\d:]+[.,]\d+)/);
    if(!m)continue;
    const from=seconds(m[1]),to=seconds(m[2]);
    if(to>from)cues.push({from,to,text:lines.slice(i+1).join('\n').replace(/<[^>]*>/g,'')});
  }
  return cues.sort((a,b)=>a.from-b.from);
}
export function atTime(list,t,field='from'){
  let lo=0,hi=list.length;
  while(lo<hi){const m=(lo+hi)>>1;if(list[m][field]<=t)lo=m+1;else hi=m}
  return lo-1;
}
