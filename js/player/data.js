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
  return ['hamza-backup-v1','aaz-backup-v1'].includes(parsed?.backupFormat)&&parsed.schemaVersion===4&&object(s)&&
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
    const snapshot=JSON.stringify({playerUISnapshot:1,before,songs});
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
const resumeKey = 'playerUI.resume';

export function checkpoint(storage, key, time, duration, context = {}) {
  if (!key || !Number.isFinite(time) || time < 0) return;
  storage.setItem(resumeKey, JSON.stringify({
    ...context, key, time, duration: Number.isFinite(duration) ? duration : 0, at: Date.now()
  }));
}

export function applyCheckpoint(storage, state) {
  try {
    const point = JSON.parse(storage.getItem(resumeKey));
    if (!point || !(point.at >= state.updatedAt) || !Number.isFinite(point.time) || point.time < 0) return state;
    if ('list' in point && point.list !== (state.activeSavedPlaylistId || null)) return state;
    if (point.key !== state.trackKey) {
      if (!point.base || point.base !== state.trackKey || !point.name) return state;
      state.trackKey = point.key;
      state.trackName = point.name;
      state.trackFullPath = point.path || '';
    }
    state.currentTime = point.time;
    const list = state.savedPlaylists.find(v => v.id === state.activeSavedPlaylistId);
    if (list && (!Array.isArray(list.trackKeys) || list.trackKeys.includes(point.key))) {
      list.lastTrackKey = point.key;
      list.lastTrackName = state.trackName;
      list.lastTime = point.time;
    }
    if (point.time > 2 && point.duration > point.time + 2) {
      state.progressByKey[point.key] = { time: point.time, duration: point.duration };
    } else {
      delete state.progressByKey[point.key];
    }
  } catch (error) {
    console.warn('[Hamza] Resume point unavailable', error.name);
  }
  return state;
}
