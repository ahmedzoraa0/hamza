import assert from 'node:assert/strict';
import {createStorageManager, STORAGE_KEY} from '../app/js/modules/storage-manager.js';
import {createShortcutsManager} from '../app/js/modules/shortcuts-manager.js';
import {createArtworkCache} from '../app/js/modules/artwork-cache.js';

const memory = new Map();
let full = true;
const raw = '{"savedPlaylists":[';
memory.set(STORAGE_KEY, raw);
const storage = {
  getItem: key => memory.get(key) ?? null,
  setItem(key, value) {
    if (full && key.endsWith('.corrupt-backup')) throw new Error('quota');
    memory.set(key, value);
  },
  removeItem: key => memory.delete(key)
};
const store = createStorageManager(storage);
assert.equal(store.save({}), false);
assert.equal(memory.get(STORAGE_KEY), raw);
full = false;
assert.ok(store.update({savedPlaylists:[{id:'playlist',name:'اختبار',unknown:true,lastTime:Infinity}]}).ok);
assert.equal(memory.get(STORAGE_KEY+'.corrupt-backup'), raw);
const saved = store.load().savedPlaylists[0];
assert.equal(saved.lastTime,0);
assert.equal(saved.unknown,undefined);

const prefs = {customShortcuts:{bookmark:'Shift+F'}};
const shortcuts = createShortcutsManager({getStore:()=>prefs,persist:()=>false});
assert.equal(shortcuts.setBinding('bookmark','C',{allowOverride:true}).reason,'persist_failed');
assert.equal(shortcuts.resetBinding('bookmark').reason,'persist_failed');
assert.equal(shortcuts.resetAll(),false);
assert.deepEqual(prefs.customShortcuts,{bookmark:'Shift+F'});

const jobs = [];
const artwork = createArtworkCache(()=>new Promise(resolve=>jobs.push(resolve)));
const old = artwork.get('same');
await Promise.resolve();
artwork.clear();
const fresh = artwork.get('same');
await Promise.resolve();
jobs[0]('data:image/png;base64,YQ==');
assert.equal(await old,null);
assert.equal(artwork.size(),0);
jobs[1]('data:image/png;base64,Yg==');
assert.equal(await fresh,await artwork.get('same'));
assert.equal(jobs.length,2);
console.log('Corrupt storage, full disk, shortcut rollback and in-flight cache reset passed');
