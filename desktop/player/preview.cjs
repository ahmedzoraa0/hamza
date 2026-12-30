const { chromium }=require('playwright-core');
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve('app');
// Instrument an in-memory copy only. Validate hooks before starting Edge.
function instrumentPlayer() {
  let source=fs.readFileSync(path.join(base,'js/app/player-app.js'),'utf8');
  function substitute(needle, value) {
    if (source.split(needle).length !== 2) throw Error('Missing or ambiguous QA hook: '+needle);
    source=source.replace(needle,()=>value);
  }
  substitute('updateChecks(desktopBridge,state,handleUpdateStatus,t)', `updateChecks({
        async checkForUpdates() {
          window.qaChecks = (window.qaChecks || 0) + 1;
          return window.qaOffer || {status:'not-available'};
        }
      },state,handleUpdateStatus,t)`);
  substitute('const desktopBridge =','let desktopBridge =');
  substitute('      init().then(()=>playerUI(',`
      window.savedFixture={
        connect:bridge=>{desktopBridge=bridge},
        openFilesPicker,openFolderWithPersistence,
        save:saveCurrentQueueToLibrary,
        inspect:()=>({active:getCurrentTrack()?.name, tracks:state.allTracks.map(t=>t.name),saved:StateStore.loadSavedPlaylists().map(p=>p.nativeFilePaths)}),
        flush:()=>persistPlaybackState(),
        mini:active=>phase3.applyMiniPlayerVisuals(active,false),
        full:active=>{state.windowFullscreen=active;el.mediaStage.classList.toggle('is-pseudo-fullscreen',active);onFullscreenChange()}
      };
      if(window.sessionBridge)window.savedFixture.connect(window.sessionBridge);
      window.playerUITestOpen=rows=>{
        const {tracks,subMap}=buildTracksFromDesktopEntries(rows,{preserveOrder:true});
        state.videoDisplayMode='audio';
        return applyLoadedTracks(tracks,subMap,'fixtures','input',{autoPlay:true,restoreSavedPosition:false})
      };
      init().then(()=>playerUI(`);
  return source;
}
const fixtureSource=instrumentPlayer();
const server=require('node:http').createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const dest=path.resolve(base,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
  if(!dest.startsWith(base+path.sep)||!fs.existsSync(dest)||!fs.statSync(dest).isFile()){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'})[path.extname(dest)]||'application/octet-stream');
  // Fixture access is injected only in memory on this loopback test server.
  if(url.pathname==='/js/app/player-app.js'){
    return res.end(fixtureSource);
  }
  fs.createReadStream(dest).pipe(res);
});
server.listen(0,'127.0.0.1',async()=>{
  let browser, work;
  try{
    browser=await chromium.launch({channel:'msedge',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    const errors=[];
    page.on('pageerror',err=>{console.error('PlayerError',err.stack);errors.push(err)});
    async function thumbnail(name){
      await page.screenshot({path:'captures/'+name+'.jpg',quality:60});
    }
    await page.goto('http://127.0.0.1:'+server.address().port);
    const ui=page.frameLocator('iframe').first();
    await ui.locator('.playerUIRail button').first().waitFor({timeout:15000});
    async function capture(name){
      await page.waitForTimeout(400);
      const metrics=await ui.locator('body').evaluate(el=>[...el.querySelectorAll('#audioStage,#mediaStage,.workspace,.stage-banners,.playerUIHome,.playerUIRail,#appShell,.dock-controls,#playerUIDialog,.playerUIGrid,.playerUIModes')].map(e=>[e.id||e.className,...['x','y','width','height'].map(k=>Math.round(e.getBoundingClientRect()[k])),e.scrollWidth]));
      console.log('PlayerLayout',name,JSON.stringify(metrics));
      await page.screenshot({path:'captures/'+name+'.png'});
      const bounds=Object.fromEntries(metrics.map(([key,x,y,w,h])=>[key,{x,y,w,h}]));
      for(const key of ['playerUIHome','playerUIModes']){
        const b=bounds[key];
        if(b.y<0||b.h<16||b.y+b.h>bounds['dock-controls'].y)throw Error('Stage outside viewport: '+key);
      }
    }
    const assert=require('node:assert/strict');
    const drawer=key=>ui.locator('.playerUIRail [data-drawer="'+key+'"]');
    const {openView,verifyMenus}=require('./experience-check.cjs');
    assert.equal(await ui.locator('.playerUIHome h1').textContent(), 'همزة');
    assert.equal(await page.locator('#tabStripBrand span').first().textContent(), 'همزة');
    await capture('Home');
    const expectDrawer=(frame,key)=>frame.locator('#sidebarPane[data-drawer="'+key+'"]').waitFor({state:'attached',timeout:5000});
    await expectDrawer(ui,'queue');
    assert.ok(await ui.locator('#panelQueue').isVisible());
    await page.locator('#newTabBtn').click();
    const second=page.frameLocator('iframe').nth(1);
    await expectDrawer(second,'queue');
    await second.locator('.playerUIRail [data-drawer=saved]').click();
    await expectDrawer(ui,'saved');
    await page.reload();
    await expectDrawer(ui,'saved');
    await drawer('saved').click();
    await page.locator('#newTabBtn').click();
    await expectDrawer(second,'');
    await second.locator('.playerUIRail [data-drawer=favorites]').click();
    await expectDrawer(ui,'favorites');
    await second.locator('.playerUIRail [data-drawer=favorites]').click();
    await expectDrawer(ui,'');
    await page.reload();
    await expectDrawer(ui,'');
    console.log('Shared sidebar defaults, selection, close and restart passed');
    for(const opener of ['.playerUISearch','.playerUIMore','themes','customize','#openSettingsBtn']){
      if(['themes','customize'].includes(opener))await openView(ui,opener);
      else await ui.locator(opener).click({timeout:4000});
      const settings=opener==='#openSettingsBtn';
      const modal=ui.locator(settings?'#settingsModal':'#playerUIDialog');
      const x=ui.locator(settings?'#closeSettingsBtn':'.playerUIClose');
      await modal.waitFor({state:'visible'});
      await modal.evaluate(async el=>await Promise.all(el.getAnimations({subtree:true}).filter(a=>a.animationName==='enter').map(a=>a.finished)));
      const y=(await x.boundingBox()).y;
      await ui.locator(settings?'.settings-body':'.playerUIBody').evaluate(e=>e.scrollTop=e.scrollHeight);
      await page.waitForTimeout(100);
      assert.equal((await x.boundingBox()).y,y);
      await ui.locator(settings?'#settingsModalTitle':'#playerUIDialog header strong').click();
      assert.ok(await modal.isVisible());
      await page.mouse.click(12,108);
      await modal.waitFor({state:'hidden',timeout:2500});
      console.log('OutsideClose',opener);
    }
    const stage=ui.locator('#mediaStage');
    const full=await stage.boundingBox();
    for(const key of ['queue','saved','library','favorites']){
      await drawer(key).click();
      const pane=await ui.locator('#sidebarPane').boundingBox();
      assert.ok(pane&&pane.x>full.width/2&&(await stage.boundingBox()).x<pane.x);
      assert.equal(await ui.locator('.sidebar-top-tabs').isVisible(),false);
      assert.equal(await ui.locator('#sidebarPane').getAttribute('data-drawer'),key);
      assert.equal(await ui.locator('.sidebar-panel:visible').count(),1);
      await drawer(key).click();
      assert.equal((await stage.boundingBox()).width,full.width);
    }
    console.log('Drawer toggles and expansion passed');
    await ui.locator('.playerUIMore').click();
    assert.equal(await ui.locator('#playerUIDialog input[type=search]').count(),0);
    await page.keyboard.press('Escape');
    await ui.locator('.playerUISearch').click();
    await ui.locator('#playerUIDialog input').fill('customize');
    await page.keyboard.press('Escape');
    await ui.locator('#langToggleBtn').click({timeout:5000});
    await capture('Language');await thumbnail('language');
    await openView(ui,'customize');
    await capture('Interface');await thumbnail('interface');
    await page.keyboard.press('Escape');
    await openView(ui,'themes');
    await capture('Themes');await thumbnail('themes');
    await page.keyboard.press('Escape');
    await ui.locator('#lyricsToggleBtn').click({timeout:5000});
    await capture('Lyrics');
    await page.setViewportSize({width:800,height:580});
    await capture('Small');
    await ui.locator('#lyricsCloseBtn').click({timeout:3500});
    await page.setViewportSize({width:1280,height:800});
    await ui.locator('#langToggleBtn').click();
    await ui.locator('body').evaluate(async()=>{
      const rate=16000,n=rate*26;
      const buf=new ArrayBuffer(44+2*n),v=new DataView(buf);
      const str=(p,s)=>[...s].forEach((x,i)=>v.setUint8(p+i,x.charCodeAt(0)));
      const u=(p,x)=>v.setUint32(p,x,true);
      str(0,'RIFF');u(4,36+2*n);str(8,'WAVEfmt ');u(16,16);u(20,65537);u(24,rate);u(28,2*rate);u(32,1048578);str(36,'data');u(40,n*2);
      for(let i=0;i<n;i++)v.setInt16(44+i*2,3600*Math.sin(i*(.11+.01*Math.sin(i/rate)))+1700*Math.sin(i*.77),true);
      const fileUrl=URL.createObjectURL(new Blob([buf],{type:'audio/wav'}));
      await window.playerUITestOpen([{fileUrl,kind:'audio',name:'Morning light.wav',artist:'همزة',album:'Sound tests',ext:'WAV',size:buf.byteLength,fullPath:'',key:'wav'}]);
    });
    await ui.locator('[data-choice=viz]').click();
    await page.waitForTimeout(400);
    assert.equal(await ui.locator('#showVideoBtn').isVisible(),false);
    console.log('Audio-only display passed');
    for(const i of [0,1,2,3,4,5,6,7,8,9,10]){
      await openView(ui,'themes');
      await ui.locator('.playerUIGrid button').nth(i).click();
      await page.waitForTimeout(230);
      const key=await ui.locator('html').getAttribute('data-skin')||'foliage';
      await page.screenshot({path:'captures/Theme-'+key+'.png'});
      console.log('Skin',key);
      if(['egyptian','winter'].includes(key))await thumbnail(key);
      const drawn=await ui.locator('#visualizerCanvas').evaluate(c=>{
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        return pixels.some((v,i)=>i%4===3&&v>50)
      });
      assert.ok(drawn,'No visualization for '+key);
      if(['egyptian','winter','summer','islamic'].includes(key)){
        await ui.locator('[data-choice=ambient]').click();
        await page.waitForTimeout(200);
        await page.screenshot({path:'captures/Scene-'+key+'.png'});
        await ui.locator('[data-choice=viz]').click();
      }
    }
    await openView(ui,'themes');
    await ui.locator('.playerUIGrid button').first().click();
    await verifyMenus(page,ui,thumbnail);
    const checks=require('./layout-check.cjs');
    await checks.layout(page,ui,thumbnail);
    await require('./responsive-check.cjs')(page,ui);
    work=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'hamza-media-'));
    await require('./media-check.cjs')(page,ui,work);
    await checks.saved(page,ui,thumbnail);
    await require('./tab-check.cjs')(page);
    if(errors.length)throw errors[0];
    // Exercise the real initial-tab timer and both manual entry points in a fresh session.
    const qa = await browser.newPage({viewport:{width:1280,height:800}});
    await qa.goto('http://127.0.0.1:'+server.address().port);
    const frame = qa.frameLocator('iframe').first();
    await frame.locator('.playerUIRail button').first().waitFor({timeout:15000});
    const body = frame.locator('body');
    for(let i=0;i<60 && !(await body.evaluate(()=>window.qaChecks));i++) await qa.waitForTimeout(150);
    assert.equal(await body.evaluate(()=>window.qaChecks),1);
    assert.equal(await frame.locator('#updateBanner').isVisible(),false);
    await body.evaluate(()=>{window.qaOffer={status:'available',version:'2.0.3'}});
    await frame.locator('#setCheckUpdatesBtn').evaluate(b=>b.click());
    await frame.locator('#updateBannerText').filter({hasText:'2.0.3'}).waitFor({timeout:4000});
    assert.equal(await body.evaluate(()=>window.qaChecks),2);
    await body.evaluate(()=>{window.qaOffer={status:'not-available'}});
    await frame.locator('[data-cmd="check-updates"]').first().evaluate(b=>b.click());
    await frame.locator('#updateBanner').waitFor({state:'hidden',timeout:4000});
    assert.equal(await body.evaluate(()=>window.qaChecks),3);
    await qa.close();
    // Only the disposable Windows installer job consumes this file after preview.
    if(process.env.GITHUB_ACTIONS==='true' && process.env.RUNNER_ENVIRONMENT==='github-hosted'){
      fs.mkdirSync('samples',{recursive:true});
      fs.copyFileSync(path.join(work,'sample.mp4'),'samples/sample.mp4',fs.constants.COPYFILE_EXCL);
    }
    console.log('Player update QA passed: startup, manual settings and menu, new version and stale offer removal');
  }catch(err){console.error('PlayerError',err.stack);process.exitCode=1}
  finally{
    try { await browser?.close() }
    finally {
      server.close();
      if(work) fs.rmSync(work,{recursive:true,force:true,maxRetries:3});
    }
  }
});
