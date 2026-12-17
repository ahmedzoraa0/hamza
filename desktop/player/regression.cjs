const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const app=path.resolve(__dirname,'../app');
const moduleAt=name=>import(pathToFileURL(path.join(app,name)).href);
async function main(){
 const {createStorageManager,STORAGE_KEY,BACKUP_PRE_RESTORE_KEY}=await moduleAt('js/modules/storage-manager.js');
 const {checkpoint,putLyrics,readLyrics}=await moduleAt('js/player/data.js');
 const map=new Map();let deny='';
 const storage={getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k),setItem(k,v){if(k===deny)throw Error('quota');map.set(k,v)}};
 const store=createStorageManager(storage);
 const rows=(n,build)=>Array.from({length:n},(_,i)=>build(i));
 const savedPlaylists=rows(251,i=>({id:String(i),name:'قائمة '+i}));
 const folders=rows(61,i=>({path:'Folder'+i,items:i?[]:rows(5001,j=>({name:'Track'+j}))}));
 assert.ok(store.update({trackKey:'x',savedPlaylists,mediaLibrary:{folders}}).ok);
 const before=map.get(STORAGE_KEY);
 checkpoint(storage,'x',123,400);
 assert.equal(map.get(STORAGE_KEY),before);
 assert.equal(store.load().currentTime,123);
 for(const state of [[],{},null,{savedPlaylists:[]}]){
   assert.equal(store.importBackupJson(JSON.stringify({backupFormat:'hamza-backup-v1',schemaVersion:4,state})).ok,false);
   assert.equal(map.get(STORAGE_KEY),before);
 }
 for(let i=0;i<35;i++)putLyrics(storage,'song'+i,{lyrics:'كلمات',translation:'Text'});
 putLyrics(storage,'long',{lyrics:'ع'.repeat(200000),translation:'long'});
 const backup=store.exportBackupJson();
 assert.equal(JSON.parse(backup).lyrics.long.lyrics.length,200000);
 assert.equal(Object.keys(JSON.parse(backup).lyrics).length,36);
 assert.ok(store.update({savedPlaylists:[]}).ok);
 putLyrics(storage,'long',{lyrics:'new',translation:''});
 for(const key of [BACKUP_PRE_RESTORE_KEY,'hamza_lyrics_v1',STORAGE_KEY]){
   deny=key;
   assert.equal(store.importBackupJson(backup).ok,false);
   assert.equal(readLyrics(storage).long.lyrics,'new');assert.equal(store.load().savedPlaylists.length,0);
 }
 deny='';
 assert.ok(store.importBackupJson(backup).ok);
 const s=store.load();
 assert.deepEqual([s.savedPlaylists.length,s.mediaLibrary.folders.length,s.mediaLibrary.folders[0].items.length],[251,61,5001]);
 assert.equal(readLyrics(storage).long.lyrics.length,200000);
 assert.ok(store.rollbackLastRestore().ok);
 assert.equal(readLyrics(storage).long.lyrics,'new');
 assert.equal(store.load().savedPlaylists.length,0);
 console.log('Player large library, checkpoint, lyrics, malformed import, quota and rollback checks passed');
}
main().then(()=>{
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'reliability.mjs')],{stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'interaction.mjs')],{stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'readiness.mjs')],{stdio:'inherit'});
}).catch(err=>{console.error(err);process.exitCode=1});
