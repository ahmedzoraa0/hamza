const assert = require('node:assert/strict');

module.exports = async function checkSession(page) {
  // Only the Windows preview injects a file picker. Exercise real media playback,
  // tab creation, persisted session, reload, selection and the actual banner.
  await page.addInitScript(() => {
    if (window === window.top) return;
    window.sessionBridge = {
      async inspectPaths(paths) {
        const data = Uint8Array.from(atob(await window.prepareMedia({path:'mp4',action:'original'})), c=>c.charCodeAt(0));
        return { entries: paths.map(fullPath => ({
          fullPath, kind:'video', ext:'mp4', name:fullPath.split('/').pop(), size:data.length,
          fileUrl:URL.createObjectURL(new Blob([data],{type:'video/mp4'}))
        })) };
      },
      findNearbySubtitle:async()=>null
    };
  });
  const frame = i => page.frameLocator('iframe.tab-frame').nth(i);
  const media = i => frame(i).locator('#mediaEngine');
  const open = async (i, paths, time) => {
    await frame(i).locator('.playerUIRail').waitFor({ timeout:8000 });
    await frame(i).locator('body').evaluate(async (_, paths) => {
      const rows = await window.sessionBridge.inspectPaths(paths);
      await window.playerUITestOpen(rows.entries);
    }, paths);
    await media(i).evaluate(async (el, time) => {
      el.pause();
      if (el.readyState < 1) await new Promise(done=>el.addEventListener('loadedmetadata', done, {once:true}));
      el.currentTime = time;
    }, time);
  };
  await page.reload();
  await open(0, ['D:/one.mp4','D:/two.mp4'], 1.1);
  await frame(0).locator('body').evaluate(()=>window.savedFixture.save('Tab A'));
  await page.locator('#newTabBtn').click();
  await open(1, ['D:/three.mp4'], 2.2);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('hamza_tabs_v1'))?.tabs?.[1]?.time > 2,
    null, {timeout:8000});
  await page.reload();
  const button = frame(0).locator('#resumeSessionBtn:has([data-i18n=restoreTabs])');
  await button.waitFor({timeout:8000});
  await page.screenshot({path:'captures/Restore-tabs.png'});
  await button.click();
  await page.locator('iframe.tab-frame').nth(1).waitFor({state:'attached',timeout:8000});
  await page.waitForFunction(()=>[...document.querySelectorAll('iframe.tab-frame')].every((frame,i)=>{
    const el = frame.contentDocument?.getElementById('mediaEngine');
    return el && !el.seeking && Math.abs(el.currentTime - [1.1,2.2][i]) < .15;
  }), null, {timeout:13000});
  assert.equal(await page.locator('iframe.tab-frame').count(), 2);
  assert.ok(await page.locator('iframe.tab-frame').nth(1).evaluate(f=>f.classList.contains('is-active')));
  for (const i of [0,1]) {
    assert.ok(await media(i).evaluate(el=>el.paused));
    assert.equal(await frame(i).locator('#resumeBanner').evaluate(b=>b.hidden), true);
    assert.deepEqual(await frame(i).locator('body').evaluate(()=>window.savedFixture.inspect().tracks),
      i ? ['three.mp4'] : ['one.mp4','two.mp4']);
  }
  console.log('Restore all tabs passed: saved + unsaved queues, independent positions, active tab and pause');
};
