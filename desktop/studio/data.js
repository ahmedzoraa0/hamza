// Imported only by the assembled Windows frontend.
const lyricsKey='hamza_lyrics_v1';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const text=x=>typeof x==='string'&&x.trim().length>0;
const list=(x,check)=>Array.isArray(x)&&x.every(check);
export function validLyrics(x){
  return object(x)&&Object.entries(x).every(([key,row])=>text(key)&&object(row)&&
    ['lyrics','translation'].every(k=>typeof row[k]==='string'&&row[k].length<=200000));
}
export function readLyrics(storage){
  const data=JSON.parse(storage.getItem(lyricsKey)??'{}');
  if(!validLyrics(data))throw Error('Unreadable lyrics');
  return data;
}
export function putLyrics(storage,key,data){
  if(!text(key))throw Error('Missing track');
  const next={...readLyrics(storage),[key]:{lyrics:data.lyrics,translation:data.translation,updatedAt:Date.now()}};
  if(!validLyrics(next))throw Error('Invalid lyrics');
  storage.setItem(lyricsKey,JSON.stringify(next));
}
export function validateBackup(parsed){
  const s=parsed?.state;
  return parsed?.backupFormat==='aaz-backup-v1'&&parsed.schemaVersion===4&&object(s)&&
    list(s.savedPlaylists,p=>object(p)&&text(p.id)&&text(p.name)&&
      (p.trackMeta==null||list(p.trackMeta,object))&&(p.nativeFilePaths==null||list(p.nativeFilePaths,text)))&&
    list(s.watchHistory,h=>object(h)&&text(h.id)&&text(h.title))&&
    object(s.mediaLibrary)&&list(s.mediaLibrary.folders,f=>object(f)&&text(f.path)&&list(f.items,i=>object(i)&&text(i.name)))&&
    list(s.starredKeys,text)&&list(s.watchedKeys,text)&&object(s.progressByKey)&&object(s.bookmarksByKey)&&
    object(s.playbackSettings)&&object(s.customShortcuts)&&
    (parsed.lyrics===undefined||validLyrics(parsed.lyrics));
}
// Save the complete previous pair before replacing either live key. Never
// delete the previous snapshot to make room for an unverified import.
export function replaceState(storage,key,rollback,state,lyrics,save){
  try{
    const before=storage.getItem(key),songs=storage.getItem(lyricsKey);
    const snapshot=JSON.stringify({studioSnapshot:1,before,songs});
    storage.setItem(rollback,snapshot);
    if(storage.getItem(rollback)!==snapshot)return false;
    if(lyrics!==undefined)storage.setItem(lyricsKey,JSON.stringify(lyrics));
    try{if(save(state))return true}catch{/* restore the old lyrics below */}
    if(lyrics!==undefined){
      if(songs===null)storage.removeItem(lyricsKey);else storage.setItem(lyricsKey,songs);
    }
  }catch{return false}
  return false;
}
export function checkpoint(storage,key,time,duration){
  if(!key||!Number.isFinite(time)||time<0)return;
  storage.setItem('studio.resume',JSON.stringify({key,time,duration:Number.isFinite(duration)?duration:0,at:Date.now()}));
}
export function applyCheckpoint(storage,s){
  try{
    const p=JSON.parse(storage.getItem('studio.resume'));
    if(p&&p.key===s.trackKey&&p.at>=s.updatedAt&&Number.isFinite(p.time)&&p.time>=0){
      s.currentTime=p.time;
      const pl=s.savedPlaylists.find(v=>v.id===s.activeSavedPlaylistId);
      if(pl&&pl.lastTrackKey===p.key)pl.lastTime=p.time;
      if(p.time>2&&p.duration>p.time+2)s.progressByKey[p.key]={time:p.time,duration:p.duration};
    }
  }catch{/* The last complete session remains usable. */}
  return s;
}
