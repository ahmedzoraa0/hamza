import assert from 'node:assert/strict';
import test from 'node:test';
import {atTime,items,parseCues,nextIndex,picture,resume} from '../js/android/model.js';
import {worlds} from '../js/player/worlds.js';

test('Content URIs, including two files with the same name, are stable across a restart',()=>{
  const one={name:'recital.mp3',kind:'audio',fullPath:'content://media/audio/1'};
  const two={...one,fullPath:'content://media/audio/2'};
  const q=items([one,two,one,{...one,fullPath:'https://example.invalid/stream'}]);
  assert.equal(q.length,2);
  assert.notEqual(q[0].key,q[1].key);
  assert.deepEqual(items(JSON.parse(JSON.stringify(q))),q);
  const s={playbackSettings:{resumePreviousPosition:true},progressByKey:{[q[0].key]:{time:22,duration:95}}};
  assert.equal(resume(s,q[0]),22);
  assert.equal(resume(s,q[1]),0);
  s.playbackSettings.resumePreviousPosition=false;
  assert.equal(resume(s,q[0]),0);
});

test('Automatic end, manual skip and shuffle respect queue bounds',()=>{
  assert.equal(nextIndex(1,2,1,'off',false,true),-1);
  assert.equal(nextIndex(1,2,1,'all',false,true),0);
  assert.equal(nextIndex(1,2,1,'one',false,true),1);
  assert.equal(nextIndex(1,2,1,'one',false,false),0);
  assert.equal(nextIndex(0,2,-1,'off',false),1);
  for(let i=0;i<5;i++)for(const random of [0,.3,.999]){
    const x=nextIndex(i,5,1,'all',true,true,()=>random);
    assert.ok(x!==i && x>=0 && x<5);
  }
});

test('Landscape, portrait and zoom keep the video centered and bounded',()=>{
  const box={x:20,y:50,width:320,height:360};
  assert.deepEqual(picture(box,1920,1080,'default'),{x:20,y:140,width:320,height:180});
  assert.deepEqual(picture(box,1920,1080,'fill'),box);
  assert.deepEqual(picture(box,1920,1080,'default',2,900,900),{x:20,y:50,width:640,height:360});
  const narrow=picture(box,1080,1920,'default');
  assert.equal(narrow.height,360);
  assert.equal(narrow.x+narrow.width/2,180);
});

test('Arabic SRT and VTT cues use the native clock and strip markup',()=>{
  const cues=parseCues('WEBVTT\n\n00:02.250 --> 00:03.550\n<b>همزة</b>\n\n2\n00:00:07,000 --> 00:00:11,000\nنص');
  assert.equal(cues.length,2);
  assert.equal(atTime(cues,2),-1);
  assert.equal(cues[atTime(cues,2.25)].text,'همزة');
  assert.equal(cues[atTime(cues,8)].text,'نص');
});
test('The mobile picker consumes the desktop catalog in its approved order',()=>{
  assert.deepEqual(worlds.map(w=>w.id),['foliage','winter','spring','summer','autumn','egyptian','islamic','glass','minecraft','lego','roblox']);
});
