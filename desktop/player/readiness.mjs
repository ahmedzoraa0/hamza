import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCues } from '../app/js/player/subtitles.js';
import { searchLyrics } from '../app/js/player/lyrics-search.js';
import { sessionWriter } from '../app/js/player/session.js';
import { applyCheckpoint } from '../app/js/player/data.js';
import { watchFailures, useErrorHandler } from '../app/js/player/diagnostics.js';

const root = fileURLToPath(new URL('../app/', import.meta.url));
const config = JSON.parse(fs.readFileSync(path.resolve(root, '../src-tauri/tauri.conf.json')));
assert.doesNotMatch(config.app.security.csp, /127\.0\.0\.1:\*|unsafe-eval/);
assert.match(config.app.security.csp, /script-src 'self';/);
assert.match(config.app.security.csp, /https:\/\/lrclib\.net/);
for (const name of fs.readdirSync(root, { recursive: true }).filter(n => n.endsWith('.js'))) {
  const js = fs.readFileSync(path.join(root, name), 'utf8');
  if (path.basename(name) !== 'audio-outputs.js') assert.doesNotMatch(js, /getUserMedia\s*\(/, name);
  assert.doesNotMatch(js, /\.innerHTML\s*[+]?=\s*`[^`]*\$\{/, name);
  assert.doesNotMatch(js, /catch\s*(?:\([^)]*\))?\s*\{\s*\}|\.catch\(\s*\(\)\s*=>\s*\{\s*\}/, name);
}
const good = '1\r\n00:00:01,000 --> 00:00:02,000\r\nهمزة';
for (const raw of ['', 'bad', '99:99:99,999 --> 99:99:99,999\nwrong',
  '00:02.000 --> 00:01.000\nreverse', '00:01.000 --> 00:02.000\n  ']) {
  assert.equal(readCues(raw).count, 0);
}
const mixed = readCues(good + '\n\n2\n00:00:04,000 --> 00:00:01,000\nwrong');
assert.deepEqual([mixed.count, mixed.rejected], [1, 1]);
assert.match(mixed.vtt, /همزة/);
assert.match(readCues('WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nA').vtt, /align:start/);

const local = new Map();
const clock = { setTimeout: fn => (clock.task = fn), clearTimeout: () => { clock.task = null; } };
const state = { allTracks: Array.from({length:4000}, (_, i) => ({ key: String(i) })),
  savedSession: { trackKey: '1' }, activeSavedPlaylistId: 'list' };
let writes = 0;
let item = { key:'1', name:'first' };
const writer = sessionWriter({
  storage: () => ({ setItem:(k, v) => local.set(k, v) }),
  state, media:{duration:600}, track:()=>item, clock,
  snapshot:()=>{ writes++; writer.committed(); }, onFailure:assert.fail
});
writer.selected(0);
for (let i = 1; i <= 300; i++) writer.position(i);
assert.equal(writes, 1);
assert.ok(local.get('playerUI.resume').length < 512);
item = {key:'2',name:'second'};
writer.selected(12);
writer.position(25);
const restored = applyCheckpoint({getItem:k=>local.get(k)}, {
  trackKey:'1', updatedAt:0, savedPlaylists:[{id:'list'}], activeSavedPlaylistId:'list', progressByKey:{}
});
assert.deepEqual([restored.trackKey,restored.currentTime,restored.savedPlaylists[0].lastTime], ['2',25,25]);
clock.task();
assert.equal(writes,2);
const w = new EventTarget();
let notified = 0;
useErrorHandler({ log:()=>{}, notify:()=>notified++ });
watchFailures(w);
w.dispatchEvent(new Event('unhandledrejection'));
w.dispatchEvent(new Event('unhandledrejection'));
assert.equal(notified,1);
const original = globalThis.fetch;
const lookup = win => searchLyrics(win,{name:'Song.mp3'}, 100, rows=>rows[0]);
try {
  assert.equal((await lookup({navigator:{onLine:false}})).issue,'offline');
  globalThis.fetch = async () => ({ok:false,status:503});
  assert.equal((await lookup(globalThis)).issue,'service');
  globalThis.fetch = async () => ({ok:true,json:async()=>[]});
  assert.equal((await lookup(globalThis)).issue,'empty');
  globalThis.fetch = async () => {throw Error('Network');};
  assert.equal((await lookup(globalThis)).issue,'network');
  assert.equal((await lookup({setTimeout:fn=>fn(),clearTimeout})).issue,'timeout');
} finally {
  globalThis.fetch = original;
}
console.log('Player CSP, privacy, diagnostics, cue validation, 4000-track session and lyrics checks passed');
const { discoverOutputs } = await import('../app/js/player/audio-outputs.js');
{
  let active = false;
  let opened = 0;
  const devices = {
    async getUserMedia(options) {
      assert.deepEqual(options, {audio:true, video:false});
      opened++;
      active = true;
      return {getTracks: () => [{stop() { active = false; }}]};
    },
    async enumerateDevices() {
      assert.ok(active);
      return ['audioinput','audiooutput','audiooutput'].map(kind => ({kind}));
    }
  };
  assert.equal(await discoverOutputs(devices, async () => false), null);
  assert.equal(opened, 0);
  assert.equal((await discoverOutputs(devices, async () => true)).length, 2);
  assert.equal(active, false);
  devices.enumerateDevices = async () => { throw Error('read failed'); };
  await assert.rejects(discoverOutputs(devices, async () => true), /read failed/);
  assert.equal(active, false);
  devices.getUserMedia = async () => { throw new DOMException('denied','NotAllowedError'); };
  await assert.rejects(discoverOutputs(devices, async () => true), { name:'NotAllowedError' });
  assert.equal(opened, 2);
  console.log('Output discovery consent, filtering, denial and track shutdown passed');
}

const { matrix, defaults, detector } = await import('../app/js/player/channel-tools.js');
for (const side of ['left','right']) {
  const detect = detector();
  const levels = side === 'left' ? [0.22, 0] : [0, 0.22];
  for (let i = 0; i < 5; i++) assert.equal(detect(...levels), '');
  assert.equal(detect(...levels), side);
  const mix = matrix({...defaults, repair:true}, side);
  assert.deepEqual(mix, side === 'left' ? [1,0,1,0] : [0,1,0,1]);
  assert.equal(detect(.2, .15), '');
  assert.equal(detect(0, 0), '');
}
assert.deepEqual(matrix(defaults), [1,0,0,1]);
assert.deepEqual(matrix({...defaults, mono:true}), [.5,.5,.5,.5]);
assert.deepEqual(matrix({...defaults, swap:true}), [0,1,1,0]);
assert.deepEqual(matrix({...defaults, balance:100}), [0,0,0,1]);
console.log('Stereo, one-sided repair, swap, balance and mono passed');

import { mergeFolder, refreshResume, savedRows, sameSnapshot, sameFile } from '../app/js/player/folder-refresh.js';
{
  const make = (file, key, size = 50) => ({ fullPath: 'D:/Music/' + file, key, name: file, size });
  const old = [make('B.mp3', 'keep'), make('old.mp4', 'gone'), make('A.mp3', 'last')];
  const next = [make('a.mp3', 'a'), make('new.mp4', 'new'), make('B.mp3', 'b'), make('new.mp4', 'dup')];
  next[2].fullPath = '\\\\?\\d:\\music\\B.mp3';
  const list = { id: 'p', nativeFolderPath: 'D:/Music', nativeFilePaths: old.map(x => x.fullPath),
    trackMeta: [...old].reverse(), lastTrackKey: 'keep', lastTime: 17 };
  const { tracks, added, removed } = mergeFolder(savedRows(list), next);
  assert.deepEqual([added, removed], [1, 1]);
  assert.deepEqual(tracks.map(t => t.key), ['keep', 'last', 'dup']);
  assert.equal(sameFile(old[0], tracks[0]), true);
  assert.equal(sameFile(old[0], make('B.mp3', 'keep', 65)), false);
  refreshResume(list, old, tracks);
  assert.equal(list.lastTime, 17);
  list.lastTrackKey = 'gone';
  refreshResume(list, old, tracks);
  assert.deepEqual([list.lastTrackKey, list.lastTime], ['keep', 0]);
  assert.ok(sameSnapshot(list, { ...list, name: 'renamed' }));
  assert.ok(!sameSnapshot(list, { ...list, nativeFilePaths: tracks.map(t => t.fullPath) }));
  refreshResume(list, old, []);
  assert.equal(list.lastTrackKey, '');
  assert.equal(mergeFolder(tracks, tracks).added, 0);
  console.log('Folder order, additions, removal, path aliases, empty list and resume checks passed');
}

import { parseSession, snapshotTab, workspaceSession, tabSession, sessionKey } from '../app/js/player/tab-session.js';
{
  const one = { fullPath: 'D:/one.mp4', key: 'x', name: 'one.mp4' };
  const point = snapshotTab({ allTracks:[one], activeSavedPlaylistId:'saved' }, one,
    { currentTime:42, paused:false });
  const second = snapshotTab({ allTracks:[one], pendingSeekTime:16 }, one,
    { currentTime:0, paused:true });
  assert.deepEqual(point.paths, []);
  assert.deepEqual(second.paths, [one.fullPath]);
  const saved = { active:2, tabs:[point,null,second] };
  assert.equal(parseSession(JSON.stringify(saved)).tabs[2].time,16);
  assert.equal(parseSession('{"tabs":[{},{}],"active":1}'), null);
  assert.equal(parseSession('{"tabs":[null],"active":-1}'), null);
  const storage = new Map([[sessionKey, JSON.stringify(saved)]]);
  const win = Object.assign(new EventTarget(), {
    document:new EventTarget(), setTimeout:()=>0, clearTimeout:()=>{},
    localStorage:{
      getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k)
    }
  });
  let focus = 0, offered;
  const calls = [], tabs = [];
  function create() {
    const id = tabs.length;
    const api = {
      offer:n=>{offered=n}, dismiss:()=>{}, read:()=>saved.tabs[id],
      restore:(entry,selected)=>calls.push([id,entry?.time,selected])
    };
    const tab = { id, iframe:{contentWindow:{[tabSession]:api}} };
    tabs.push(tab);
    return tab;
  }
  const initial = create();
  const session = workspaceSession({tabs, win, activeId:()=>focus, create, activate:i=>{focus=i}});
  session.ready(initial);
  assert.equal(offered,3);
  session.save();
  assert.ok(storage.has(sessionKey));
  session.restore(initial);
  session.restore(initial);
  session.ready(tabs[1]);
  session.ready(tabs[2]);
  await new Promise(done=>setTimeout(done,0));
  assert.equal(focus,2);
  assert.deepEqual(calls,[[0,42,false],[1,undefined,false],[2,16,true]]);
  tabs.pop();
  win.dispatchEvent(new Event('pagehide'));
  assert.equal(JSON.parse(storage.get(sessionKey)).tabs.length,2);
  session.forget();
  assert.ok(!storage.has(sessionKey));
  console.log('Tab session validation, active selection, blank tabs, closed tabs and history reset passed');
}
