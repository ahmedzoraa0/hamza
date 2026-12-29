const assert=require('node:assert/strict');
// Measure against the viewport, not the width of the button group.
async function checkAnchors(ui, surface = 'main') {
  const metrics = await ui.locator('body').evaluate((_, mode) => {
    const full = mode === 'video';
    const mini = mode === 'mini';
    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    const center = selector => {
      const box = rect(selector);
      return box.width ? box.x + box.width / 2 : -1;
    };
    const play = center(full ? '#fsPlayBtn' : mini ? '#miniPlayBtn' : '#playPauseBtn');
    const prefix = full ? '#fs-' : '#';
    const result = { width: innerWidth, play };
    if (!mini) {
      const row = rect(full ? '.fs-hud-row' : '.dock-controls');
      result.left = rect(full ? '.fs-hud-left' : '.dock-now').left - row.left;
      result.right = row.right - rect(full ? '.fs-volume-video' : '.dock-controls .volume-group').right;
      result.title = rect(full ? '#fsTitleLabel' : '#dockNowTitle').width;
      result.buttons = ['prevBtn','skipBackBtn','skipForwardBtn','nextBtn'].map(id => center(prefix + id));
    }
    return result;
  }, surface);
  const info = surface + ' ' + JSON.stringify(metrics);
  assert.ok(Math.abs(metrics.play - metrics.width / 2) <= 1, info);
  if (surface === 'mini') return;
  assert.ok(metrics.title > 0 && Math.abs(metrics.left) < 1 && Math.abs(metrics.right) < 1, info);
  const [prev, back, forward, next] = metrics.buttons;
  assert.ok(prev >= 0 && prev < back && back < metrics.play && metrics.play < forward && forward < next, info);
  assert.ok(Math.abs(prev + next - metrics.width) < 2 && Math.abs(back + forward - metrics.width) < 2, info);
}

// No real microphone or speakers are used by CI. Simulate WebView2 with only
// the default output visible until access, then check actual sink arguments.
async function checkOutputs(page, ui) {
  const body = ui.locator('body');
  await body.evaluate(() => {
    const devices = navigator.mediaDevices;
    let active = false;
    const events = window.outputEvents = [];
    const mock = (host, key, value) => Object.defineProperty(host, key, { configurable:true, value });
    mock(devices, 'selectAudioOutput', undefined);
    mock(devices, 'getUserMedia', async () => {
      events.push('open');
      active = true;
      return { getTracks: () => [{stop() { events.push('stop'); active = false; }}] };
    });
    mock(devices, 'enumerateDevices', async () => {
      const labels = active ? ['default','Realtek','NVIDIA','7.1 Surround','communications'] : ['default'];
      return labels.map(label => ({ kind:'audiooutput', deviceId:label, label, groupId:label }));
    });
    for (const type of [HTMLMediaElement, AudioContext]) {
      const original = Object.getOwnPropertyDescriptor(type.prototype, 'setSinkId');
      const key = type.name;
      window[key + 'Restore'] = () => {
        if (original) Object.defineProperty(type.prototype, 'setSinkId', original);
        else delete type.prototype.setSinkId;
      };
      mock(type.prototype, 'setSinkId', async id => { events.push(id); });
    }
  });
  const events = () => body.evaluate(() => window.outputEvents);
  await ui.locator('#audioOutputBtn').click({timeout:4000});
  await ui.locator('#refreshOutputsBtn').click({timeout:4000});
  const discover = ui.locator('#discoverOutputsBtn');
  await discover.click({timeout:4000});
  await ui.locator('.playerUIQuestion [data-answer=cancel]').click({timeout:4000});
  assert.deepEqual(await events(), []);
  await discover.click({timeout:4000});
  await ui.locator('.playerUIQuestion [data-answer=accept]').click({timeout:4000});
  const row = ui.locator('#audioOutputList button').filter({hasText:'NVIDIA'});
  await row.waitFor({timeout:4000});
  assert.deepEqual(await events(), ['open','stop']);
  assert.equal(await ui.locator('#audioOutputList button').count(), 5);
  await page.screenshot({path:'captures/Audio-outputs.png'});
  await row.click({timeout:4000});
  assert.ok((await events()).includes('NVIDIA'));
  await ui.locator('#audioOutputBtn').click({timeout:4000});
  await ui.locator('#audioOutputList button').first().click({timeout:4000});
  await body.evaluate(() => {
    for (const key of ['getUserMedia','selectAudioOutput','enumerateDevices']) delete navigator.mediaDevices[key];
    for (const type of [HTMLMediaElement, AudioContext]) window[type.name + 'Restore']();
  });
  console.log('Output picker consent, devices and routing passed with simulated endpoints');
}

async function checkChannels(page, ui) {
  await ui.locator('#eqToggleBtn').click();
  const repair = ui.locator('#channel-repair');
  await repair.check({timeout:4000});
  await ui.locator('#channel-normalize').check();
  await page.screenshot({path:'captures/EQ-shortcuts.png'});
  await ui.locator('#channel-mono').check();
  assert.ok(await ui.locator('#channel-swap').isDisabled());
  await ui.locator('#eqResetBtn').click();
  assert.equal(await repair.isChecked(), false);
  assert.equal(await ui.locator('#channel-normalize').isChecked(), false);
  await ui.locator('#eqToggleBtn').click();
  const rendered = await ui.locator('body').evaluate(async () => {
    const {defaults, channelGraph} = await import('/js/player/channel-tools.js');
    async function render(options, values) {
      const ctx = new OfflineAudioContext(2, 4096, 48000);
      const input = ctx.createBufferSource();
      const data = ctx.createBuffer(values.length, 4096, 48000);
      values.forEach((v, i) => data.getChannelData(i).fill(v));
      input.buffer = data;
      const media = document.createElement('audio');
      channelGraph(ctx, input.connect(ctx.createGain()), ctx.destination, media, {...defaults, ...options});
      input.start();
      const output = await ctx.startRendering();
      return [0,1].map(i => Math.round(output.getChannelData(i)[3200] * 1000));
    }
    return Promise.all([
      render({}, [.25,.5]), render({mono:true}, [.25,.5]), render({swap:true}, [.25,.5]),
      render({balance:-100}, [.25,.5]), render({repair:true}, [.25]),
      render({repair:true}, [.25,.5]), render({delay:100}, [.25,.5])
    ]);
  });
  assert.deepEqual(rendered, [[250,500],[375,375],[500,250],[250,0],[250,250],[250,500],[0,0]]);
  console.log('Web Audio channel rendering, shortcut controls and reset passed');
}

exports.layout=async(page,ui,thumbnail)=>{
  const command=key=>require('./experience-check.cjs').openView(ui,key);
  const tab=k=>ui.locator('#playerUIDialog [data-tab='+k+']');
  await ui.locator('#openSettingsBtn').click();
  for(const key of ['Media','Audio','Playback','Video','Subtitles','Help','System','View']){
    await ui.locator('#settingsModal [data-tab='+key+']').click();
    assert.equal(await ui.locator('#settingsModal .prefsPanel:visible').count(),1);
  }
  const viewRow=await ui.locator('#setOpenThemesBtn').evaluate(b=>b.closest('.settings-row').getBoundingClientRect().height);
  assert.ok(viewRow<100,'Unexpected whitespace in settings: '+viewRow);
  await page.screenshot({path:'captures/Settings.png'});
  await thumbnail('settings');
  await ui.locator('#closeSettingsBtn').click();
  await command('customize');
  await ui.locator('[data-preset=Professional]').click();
  for(const key of ['Main','Video','Mini','Menu','Style','Fullscreen'])await tab(key).click();
  await tab('Style').click();
  const density=ui.locator('[data-choice-key=density]');
  const option=v=>ui.locator('#playerUIChoices [data-value="'+v+'"]');
  await density.click();
  assert.equal(await ui.locator('#playerUIChoices [role=option]').count(),3);
  assert.ok(await option('compact').evaluate(b=>{
    const r=b.getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b;
  }));
  await page.screenshot({path:'captures/Queue-density.png'});
  await thumbnail('density');
  await option('compact').click();
  await page.keyboard.press('Escape');await command('customize');await tab('Style').click();
  assert.equal(await density.getAttribute('data-value'),'compact');
  await density.click();await page.keyboard.press('End');await page.keyboard.press('Enter');
  assert.equal(await ui.locator('html').getAttribute('data-density'),'detailed');
  await density.click();await option('comfortable').click();
  await page.setViewportSize({width:460,height:540});
  await ui.locator('[data-choice-key=font]').click();
  assert.ok(await option('El Messiri').isVisible());await page.keyboard.press('Escape');
  assert.ok(await density.isVisible());
  await page.setViewportSize({width:1280,height:800});
  await tab('Mini').click();await ui.locator('[data-choice-key=mini]').click();await option('standard').click();
  console.log('Dropdown hit testing, keyboard, close and persistence passed');
  await tab('Fullscreen').click();
  const lyrics=ui.locator('[data-control=fsLyricsBtn]');
  assert.equal(await lyrics.isChecked(),false);
  await lyrics.check();assert.ok(await lyrics.isChecked());
  await lyrics.uncheck();
  await page.keyboard.press('Escape');
  for(const width of [460,590,591,640,800,1024,1050,1051,1210,1211,1280,1920]){
    await page.setViewportSize({width,height:width===460?540:760});
    await page.waitForTimeout(250);
    await checkAnchors(ui);
    const bad=await ui.locator('.dock-controls').evaluate(el=>{
      const boxes=[...el.querySelectorAll('button,#volumeSlider')].filter(b=>b.getClientRects().length).map(b=>[b.id||b.className,b.getBoundingClientRect()]);
      const errors=[];
      for(const [id,a] of boxes){
        if(a.left<-.5||a.right>innerWidth+.5||a.bottom>innerHeight+1)errors.push('offscreen '+id);
        for(const [other,b] of boxes){
          if(a===b)continue;
          if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5)errors.push(id+' / '+other);
        }
      }
      if(boxes.length<14)errors.push('missing controls '+boxes.length);
      return errors;
    });
    if(width===460)await thumbnail('narrow');
    assert.deepEqual(bad,[],width+'px '+bad);
    await page.screenshot({path:'captures/Professional-'+width+'.png'});
  }
  await page.setViewportSize({width:1280,height:800});
  await ui.locator('body').evaluate(() => window.savedFixture.full(true));
  await ui.locator('#mediaStage > .transport-dock').waitFor({timeout:4000});
  await checkAnchors(ui, 'audio');
  await page.screenshot({path:'captures/Audio-anchors.png'});
  await ui.locator('body').evaluate(() => window.savedFixture.full(false));
  await checkOutputs(page, ui);
  await checkChannels(page, ui);
  await command('customize');
  await ui.locator('[data-preset=Standard]').click();
  await page.keyboard.press('Escape');
  await command('themes');
  await ui.locator('[data-scheme=light]').click();
  const cards=ui.locator('.playerUIGrid button');
  assert.equal(await cards.count(),11);
  assert.equal(await cards.first().getAttribute('data-world'),'foliage');
  assert.ok((await cards.first().boundingBox()).x>(await cards.nth(1).boundingBox()).x);
  for(let i=0;i<11;i++){
    await cards.nth(i).click();
    assert.equal(await ui.locator('html').getAttribute('data-theme'),'light');
    await page.waitForTimeout(180);
    const key=await ui.locator('html').getAttribute('data-skin')||'foliage';
    await page.screenshot({path:'captures/Light-'+key+'.png'});
    if(i===0)await thumbnail('light');
    await command('themes');
  }
  await ui.locator('[data-scheme=dark]').click();
  await cards.first().click();
  console.log('Settings, 11 light themes and Professional layout at five sizes passed');
};

exports.saved=async(page,ui,thumbnail)=>{
  const body=ui.locator('body');
  const inspect=()=>body.evaluate(()=>window.savedFixture.inspect());
  const connect=mode=>body.evaluate(async(el,mode)=>{
    const data=Uint8Array.from(atob(await window.prepareMedia({path:'mp4',action:'original'})),c=>c.charCodeAt(0));
    const file=()=>URL.createObjectURL(new Blob([data],{type:'video/mp4'}));
    const make=(name,base)=>({kind:'video',ext:'mp4',fullPath:base+name,name,fileUrl:file(),size:data.length});
    const names=['001.mp4','002.mp4'];
    const list=names.map(n=>make(n,'D:\\موسيقى\\'));
    window.confirm=()=>{throw Error('Unexpected native confirmation')};
    const original=window.__TAURI__?.core?.invoke;
    window.__TAURI__={core:{invoke:async(cmd,args)=>{
      if(cmd!=='player_save_access')return original?.(cmd,args);
      sessionStorage.setItem('lastGranted',JSON.stringify(args.paths));
      return true;
    }}};
    window.savedFixture.connect({
      inspectPaths:async(paths)=>({entries:mode==='afterMove'?
        paths.filter(p=>p.startsWith('E:\\Moved\\')&&JSON.parse(sessionStorage.lastGranted).includes(p)).map(p=>make(p.split('\\').pop(),'E:\\Moved\\')):
        mode==='relocate'?[]:paths.slice(0,mode==='partial'?1:2).reverse().map(p=>make(p.split('\\').pop(),'\\\\?\\d:\\موسيقى\\'))}),
      selectFiles:async()=>({entries:[make('single.mp4','D:/')]}),
      selectFolder:async()=>({folderName:'Moved',folderPath:'E:/Moved',entries:names.map(n=>make(n,'E:\\Moved\\'))}),
      readFolder:async(folder,strict)=>{
        if(!strict || folder!=='E:/Moved')throw Error('Unexpected folder request');
        if(window.emptyScan)return {folderPath:folder,entries:[]};
        const fresh=make('001.mp4','E:\\Moved\\');
        const audio={...make('extra.mp3','E:\\Moved\\'),kind:'audio',ext:'mp3'};
        return {folderPath:folder,folderName:'Moved',entries:[fresh,audio,
          {kind:'subtitle',name:'001.srt',fullPath:'E:\\Moved\\001.srt'}]};
      },
      findNearbySubtitle:async()=>null
    });
    if(mode==='save'){
      await window.playerUITestOpen(list);
      await window.savedFixture.save('SONGS');
    }
  },mode);
  const reopen=async mode=>{
    await connect(mode);
    await ui.locator('.playerUIRail [data-drawer=saved]').click();
    await ui.locator('.saved-pl-card .saved-pl-name').first().click();
    if(['partial','relocate'].includes(mode)){
      const prompt=ui.locator('dialog.playerUIQuestion[open]');
      await prompt.waitFor({timeout:4000});
      if(mode==='relocate')await page.screenshot({path:'captures/Locate-files.png'});
      await prompt.locator('[data-answer='+(mode==='relocate'?'accept':'cancel')+']').click();
    }
    await ui.locator('#sidebarPane[data-drawer=queue]').waitFor({timeout:4500});
    await body.evaluate(()=>window.savedFixture.flush());
    const result=await inspect();
    console.log('Reopened',mode,JSON.stringify(result));
    assert.equal(result.active,'001.mp4');
    assert.deepEqual(result.tracks,mode==='partial'?['001.mp4']:['001.mp4','002.mp4']);
    assert.equal(result.saved[0].length,2);
    if(mode==='relocate')assert.ok(result.saved[0].every(p=>p.startsWith('E:\\Moved\\')));
  };
  await connect('open');
  for(const name of ['openFilesPicker','openFolderWithPersistence']){
    const playing=await body.evaluate(async(_,key)=>{
      const video=document.getElementById('mediaEngine');
      video.pause();
      await window.savedFixture[key]();
      return !video.paused;
    },name);
    assert.ok(playing,name+' should start playback');
  }
  console.log('File and folder autoplay passed');
  const rail=key=>ui.locator('.playerUIRail [data-drawer="'+key+'"]');
  if(await ui.locator('#sidebarPane').getAttribute('data-drawer')!=='queue')await rail('queue').click();
  const source=await ui.locator('#mediaEngine').evaluate(el=>{el.pause();return el.src});
  await ui.locator('#refreshFolderBtn').click();
  assert.deepEqual((await inspect()).tracks,['001.mp4','extra.mp3']);
  assert.equal(await ui.locator('#mediaEngine').evaluate(el=>el.src),source);
  await body.evaluate(async()=>{
    await window.savedFixture.openFolderWithPersistence(false);
    await window.savedFixture.save('Folder refresh');
    await window.savedFixture.openFilesPicker();
  });
  await rail('saved').click();
  const refresh=ui.locator('.saved-pl-card .folder-refresh').first();
  await refresh.click();
  const result=await inspect();
  assert.equal(result.active,'single.mp4');
  assert.deepEqual(result.saved[0],['E:\\Moved\\001.mp4','E:\\Moved\\extra.mp3']);
  await body.evaluate(()=>{window.emptyScan=true});
  await refresh.click();
  await ui.locator('dialog.playerUIQuestion[open] [data-answer=cancel]').click();
  assert.deepEqual((await inspect()).saved[0],result.saved[0]);
  await rail('saved').click();
  console.log('Folder refresh, inactive saved list, uninterrupted media and empty scan cancellation passed');
  await connect('save');
  assert.equal(await body.evaluate(()=>JSON.parse(sessionStorage.lastGranted).length),2);
  await reopen('same');
  for(const mode of ['restart','partial','relocate','afterMove']){
    await page.reload();await ui.locator('.playerUIRail').waitFor();
    await reopen(mode);
  }
  console.log('Saved playlist after reload, partial and relocation passed');
  await ui.locator('.playerUIRail [data-drawer=queue]').click();
  assert.ok(await ui.locator('.transport-dock #videoToolbar #subtitleBtn').isVisible());
  await ui.locator('#mediaEngine').evaluate(media=>media.pause());
  await require('./experience-check.cjs').edges(page,ui,thumbnail);
  await page.waitForTimeout(350);
  assert.ok(await ui.locator('.transport-dock #playerUIFileInfo').isEnabled());
  await ui.locator('#subtitleInput').setInputFiles({
    name:'screen.srt',mimeType:'text/plain',buffer:Buffer.from('1\n00:00:00,000 --> 00:00:50,000\nترجمة تجريبية · همزة\n')
  });
  const cue=ui.locator('#subtitleOverlay .subtitle-cue-box').first();
  await cue.waitFor({timeout:5000});
  const cueSize=()=>cue.evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
  const windowSize=await cueSize();
  const previous=await cue.textContent();
  await ui.locator('#subtitleInput').setInputFiles({
    name:'broken.srt',mimeType:'text/plain',buffer:Buffer.from('99:99:99,999 --> 99:99:99,999\nbad')
  });
  await ui.locator('#statusNoticeText').filter({hasText:'No readable subtitles'}).waitFor({timeout:3500});
  assert.equal(await cue.textContent(),previous);
  await ui.locator('#closeNoticeBtn').evaluate(b=>b.click());
  console.log('Invalid SRT kept the active track');
  await page.screenshot({path:'captures/Subtitle-window.png'});
  const toggle=async id=>ui.locator('#'+id).evaluate(b=>b.click());
  await toggle('themeToggleBtn');
  await toggle('langToggleBtn');
  await page.waitForTimeout(450);
  assert.equal(await ui.locator('html').getAttribute('lang'),'ar');
  assert.equal(await ui.locator('html').getAttribute('data-theme'),'light');
  assert.ok(await ui.locator('.dock-right #miniPlayerBtn').isVisible());
  assert.equal(await ui.locator('.transport-dock').evaluate(e=>getComputedStyle(e).direction),'ltr');
  assert.equal(await ui.locator('#dockNowMeta').evaluate(e=>getComputedStyle(e).direction),'ltr');
  await checkAnchors(ui);
  const ink=await ui.locator('#rotateVideoBtn').evaluate(b=>getComputedStyle(b).color.match(/\d+/g).map(Number));
  assert.ok(ink[0]+ink[1]+ink[2]<450,'Light video tools must have dark ink');
  await page.screenshot({path:'captures/Light-video-ar.png'});
  await ui.locator('#subtitleBtn').dblclick();
  const slider=ui.locator('#subFontSizeRange');
  await slider.waitFor({timeout:3500});
  assert.equal(await slider.evaluate(e=>getComputedStyle(e).direction),'ltr');
  await slider.focus();
  const originalSize=Number(await slider.inputValue());
  await page.keyboard.press('ArrowRight');
  assert.equal(Number(await slider.inputValue()),originalSize+1);
  await page.keyboard.press('ArrowLeft');
  assert.equal(Number(await slider.inputValue()),originalSize);
  await page.screenshot({path:'captures/Light-subtitles-ar.png'});
  await ui.locator('#subDoneBtn').click();
  await toggle('langToggleBtn');await toggle('themeToggleBtn');
  await page.waitForTimeout(350);
  console.log('Arabic slider, dock, mini player and light video toolbar passed');
  await page.mouse.move(400,360);
  await body.evaluate(()=>window.savedFixture.full(true));
  await page.mouse.move(470,310);
  assert.equal(await ui.locator('#fsLyricsBtn').isVisible(),false);
  assert.ok(await ui.locator('#fsBottomHud #rotateVideoBtn').isVisible());
  assert.equal(await ui.locator('#fsOrientLockBtn').isVisible(),false);
  await checkAnchors(ui, 'video');
  await page.screenshot({path:'captures/Video-anchors.png'});
  const size=()=>ui.locator('#subtitleOverlay').evaluate(e=>parseFloat(e.style.getPropertyValue('--sub-size')));
  await ui.locator('#subtitleBtn').dblclick({timeout:3500});
  const modal=ui.locator('#mediaStage #subtitleModal');
  await modal.waitFor({timeout:3500});
  await page.waitForTimeout(300);
  const before=await size();
  assert.ok(await cueSize()>windowSize,'Caption should grow in fullscreen');
  await modal.locator('#subFontSizeRange').evaluate(e=>{e.value=42;e.dispatchEvent(new Event('input'))});
  assert.ok(await size()>before);
  await modal.locator('[data-sub-offset="0.5"]').click({timeout:3500});
  assert.equal(await modal.locator('#subOffsetReadout').textContent(),'+0.50s');
  await modal.locator('#subResetBtn').click({timeout:3500});
  assert.equal(await size(),before);
  await page.screenshot({path:'captures/Subtitle-controls.png'});
  await modal.locator('#subDoneBtn').click({timeout:3500});
  await page.mouse.move(490,330);
  console.log('Fullscreen CC, scaling, delay and reset passed');
  await page.screenshot({path:'captures/Fullscreen.png'});
  await thumbnail('fullscreen');
  await ui.locator('#videoFrame.is-fs-idle').waitFor({timeout:4500});
  await page.waitForTimeout(300);
  assert.equal(await ui.locator('#fsBottomHud').isVisible(),false);
  assert.equal(await ui.locator('#mediaEngine').evaluate(el=>getComputedStyle(el).cursor),'none');
  await page.mouse.move(600,310);
  await ui.locator('#fsBottomHud').waitFor({state:'visible',timeout:2200});
  assert.notEqual(await ui.locator('#mediaEngine').evaluate(el=>getComputedStyle(el).cursor),'none');
  await body.evaluate(()=>window.savedFixture.full(false));
  await page.waitForTimeout(250);
  assert.ok(Math.abs(await cueSize()-windowSize)<.1,'Caption should return to original size');
  console.log('Fullscreen idle cursor, video tools and wake passed');
  await require('./experience-check.cjs').openView(ui,'customize');
  await ui.locator('#playerUIDialog [data-tab=Fullscreen]').click();
  await ui.locator('[data-control=fsLyricsBtn]').check();
  await page.keyboard.press('Escape');
  await body.evaluate(()=>window.savedFixture.full(true));
  await ui.locator('#fsLyricsBtn').waitFor({state:'visible',timeout:3000});
  await body.evaluate(()=>window.savedFixture.full(false));
  await page.setViewportSize({width:460,height:330});
  await body.evaluate(()=>window.savedFixture.mini(true));
  const mini=ui.locator('#miniPlayerHud .miniTools');
  await checkAnchors(ui, 'mini');
  await mini.click({timeout:5000});
  await ui.locator('#miniPlayerHud #videoToolbar #subtitleBtn').waitFor({state:'visible',timeout:2500});
  await ui.locator('#miniPlayerHud #rotateVideoBtn').click({timeout:3500});
  assert.equal(await ui.locator('#mediaEngine').evaluate(e=>e.style.rotate),'90deg');
  await page.screenshot({path:'captures/Mini-tools.png'});
  await thumbnail('mini');
  await ui.locator('#miniPlayerHud #rotateVideoBtn').dblclick({timeout:3500});
  assert.equal(await ui.locator('#mediaEngine').evaluate(e=>e.style.rotate),'0deg');
  await checkAnchors(ui, 'mini');
  console.log('Dock anchors passed in window, fullscreen and mini');
  await mini.click({timeout:5000});
  assert.equal(await ui.locator('#videoToolbar').isVisible(),false);
  await body.evaluate(()=>window.savedFixture.mini(false));
  await page.setViewportSize({width:1280,height:800});
  await ui.locator('.transport-dock #videoToolbar').waitFor({state:'visible',timeout:3000});
  console.log('Opt-in fullscreen lyrics and mini player video controls passed');
};
