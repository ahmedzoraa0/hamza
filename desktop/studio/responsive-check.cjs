const assert = require('node:assert/strict');
const { version } = require('./version.json');

// Run inside Studio's existing loopback preview. No external files or network.
module.exports = async function checkResponsive(page, ui) {
  const root = ui.locator('html');
  const settings = ui.locator('#settingsModal');
  const view = ui.locator('#menuBar [data-i18n=menuView]');
  const more = ui.locator('#menuOverflow');
  const media = ui.locator('#mediaEngine');
  const startLang = await root.getAttribute('lang');
  const initial = page.viewportSize();
  const positions = new Map();
  const order = ['foliage','winter','spring','summer','autumn','egyptian','islamic','glass','minecraft','lego','roblox'];
  const openView = async () => {
    if (await more.isVisible()) await more.click();
    await view.click({timeout: 3000});
  };
  await media.evaluate(async m => { m.currentTime = 0; await m.play(); });
  await ui.locator('#openSettingsBtn').click();
  const before = await media.evaluate(m => [m.paused, m.currentTime, performance.now()]);
  assert.equal(before[0], false, 'test needs playing audio');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  assert.ok(await settings.evaluate(d => d.contains(document.activeElement)));
  // Also simulate leaked focus after a dynamic re-render.
  await ui.locator('#openSettingsBtn').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Control+k');
  assert.ok(await settings.isVisible());
  assert.equal(await ui.locator('#studioDialog').isVisible(), false);
  const after = await media.evaluate(m => [m.paused, m.currentTime, performance.now()]);
  assert.equal(after[0], false);
  assert.ok(Math.abs(after[1]-before[1]-(after[2]-before[2])/1000) < 1);
  await page.keyboard.press('Escape');
  assert.ok(await settings.isHidden());
  await page.keyboard.press('ArrowRight');
  assert.ok(await media.evaluate((m,t)=>m.currentTime>=t+4,after[1]), 'seek restored after Escape');
  console.log('Dialog shortcuts and tab containment passed', before[1], after[1]);

  for (const lang of ['ar','en']) {
    if (await root.getAttribute('lang') !== lang) await ui.locator('#langToggleBtn').click();
    assert.equal(await root.getAttribute('dir'), lang === 'ar' ? 'rtl' : 'ltr');
    await page.setViewportSize({width:200,height:640});
    await page.waitForTimeout(220);
    assert.ok(await ui.locator('#menuOverflow').isVisible());
    assert.equal(await ui.locator('.topbar-right .studioSearch').isVisible(),false);
    await page.screenshot({path:'captures/Narrow-'+lang+'.png'});
    for (const width of [1280, 861, 860, 700, 600, 430, 390]) {
      const height = width === 1280 ? 800 : 844;
      await page.setViewportSize({width,height});
      await root.evaluate(() => document.fonts.ready.then(() => true));
      const snap = async name => {
        await page.waitForTimeout(240);
        await page.screenshot({path:'captures/Check-'+lang+'-'+width+'-'+name+'.png'});
      };
      const compact = width <= 860;
      assert.equal(await more.isVisible(), compact);
      if (compact) {
        await more.focus();
        await page.keyboard.press('Enter');
        for (let i=0; i<8 && !await view.evaluate(b=>b===document.activeElement); ++i) {
          await page.keyboard.press('Tab');
        }
        assert.ok(await view.evaluate(b=>b===document.activeElement), 'View must be reachable with Tab');
        await page.keyboard.press('Space');
      } else await view.click();
      assert.equal(await ui.locator('.studioView .menu-action:visible').count(), 3);
      assert.ok(await view.evaluate(b => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth;
      }));
      if (width !== 1280 && width !== 390) {
        await page.keyboard.press('Escape');
        if (compact) assert.equal(await more.getAttribute('aria-expanded'), 'false');
        continue;
      }
      await snap('View');
      if (compact) {
        await ui.locator('.menu-trigger[data-i18n=menuVideo]').click();
        const submenu = ui.locator('#menuBar .is-open .menu-sub-trigger').first();
        await submenu.click();
        const option = ui.locator('#menuBar .is-sub-open .menu-sub-panel .menu-action').first();
        await option.scrollIntoViewIfNeeded();
        assert.ok(await option.isVisible());
        await page.keyboard.press('Escape');
        await openView();
      }
      await ui.locator('[data-appearance=themes]').click();
      await page.mouse.move(1,1); // no theme preview hover while comparing geometry
      await snap('Themes');
      const tiles = await ui.locator('.studioGrid button').evaluateAll(items => items.map(b => ({
        id:b.dataset.world, name:b.textContent.trim(), fit:b.scrollWidth<=b.clientWidth+1,
        x:Math.round(b.getBoundingClientRect().x), y:Math.round(b.getBoundingClientRect().y)
      })));
      assert.deepEqual(tiles.map(t=>t.id), order);
      assert.equal(tiles[5].name, lang==='ar'?'مصر القديمة':'Ancient Egypt');
      assert.ok(tiles.every(t=>t.fit), JSON.stringify(tiles.filter(t=>!t.fit)));
      assert.ok(tiles[0].x>tiles[1].x);
      const cells = tiles.map(t=>[t.x,t.y]);
      if (positions.has(width)) assert.deepEqual(cells, positions.get(width));
      positions.set(width, cells);
      assert.ok(await ui.locator('[data-world=egyptian]').evaluate(b => {
        const label = b.lastChild;
        const old = label.textContent;
        try {
          label.textContent = old.repeat(15).replaceAll(' ', '');
          return b.scrollWidth <= b.clientWidth + 1;
        } finally {
          label.textContent = old;
        }
      }), 'an unbroken label must wrap inside its tile');
      await page.keyboard.press('Escape');
      await openView();
      await ui.locator('[data-appearance=customize]').click();
      assert.ok(await ui.locator('#studioDialog [data-tab=Profiles]').isVisible());
      await page.keyboard.press('Escape');
      await openView();
      await ui.locator('.studioView [data-cmd=open-settings]').click();
      await settings.locator('[data-level=advanced]').click();
      const size = async key => {
        await settings.locator('[data-tab='+key+']').click();
        if(key==='Help')assert.ok((await settings.locator('#setAppVersionLabel').innerText()).includes('v'+version), 'the About line must show the Studio version');
        if (key === 'Video') {
          const aspect=settings.locator('#setDefaultAspect');
          assert.equal(await aspect.locator('option[value=default]').textContent(),lang==='ar'?'افتراضي':'Default');
          assert.equal(await aspect.locator('option[value=fill]').textContent(),lang==='ar'?'ملء الإطار':'Fill');
          await settings.locator('.prefsPanel:visible details').evaluateAll(items => {
            for (const item of items) item.open = true;
          });
        }
        await snap(key);
        return settings.locator('.settings-body').evaluate(b=>[b.clientHeight,b.scrollHeight,b.scrollWidth-b.clientWidth]);
      };
      await settings.locator('[data-tab=System]').click();
      await snap('Privacy');
      await settings.locator('[data-tab=View]').click();
      const mini=await settings.locator('[data-uses="toggle-mini-player"]').textContent();
      assert.equal(mini.split('Ctrl+Shift+M').length,2);
      const short = await size('Help'), long = await size('Video');
      console.log('Responsive',lang,width,short,long);
      assert.ok(short[0]<long[0] && short[2]<=1 && long[2]<=1);
      assert.ok(long[1]>long[0]);
      await settings.locator('.settings-body').evaluate(b=>b.scrollTop=b.scrollHeight);
      assert.ok(await settings.locator('.settings-body').evaluate(b=>b.scrollTop>0));
      await page.keyboard.press('Escape');
    }
  }
  await page.setViewportSize(initial);
  await ui.locator('#openSettingsBtn').click();
  await settings.locator('[data-tab=Media]').click();
  await page.keyboard.press('Escape');
  if (await root.getAttribute('lang') !== startLang) await ui.locator('#langToggleBtn').click();
  console.log('Bilingual menu, settings and theme tile checks passed');
};
