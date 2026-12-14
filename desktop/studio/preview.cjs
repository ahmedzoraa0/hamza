const { chromium }=require('playwright-core');
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve('app');
const server=require('node:http').createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  const dest=path.resolve(base,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
  if(!dest.startsWith(base+path.sep)||!fs.existsSync(dest)||!fs.statSync(dest).isFile()){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'})[path.extname(dest)]||'application/octet-stream');
  fs.createReadStream(dest).pipe(res);
});
server.listen(0,'127.0.0.1',async()=>{
  let browser;
  try{
    browser=await chromium.launch({channel:'msedge',headless:true});
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.on('pageerror',err=>console.error('StudioError',err.stack));
    await page.goto('http://127.0.0.1:'+server.address().port);
    const ui=page.frameLocator('iframe').first();
    await ui.locator('.studioRail button').first().waitFor({timeout:15000});
    async function capture(name){
      await page.waitForTimeout(400);
      const metrics=await ui.locator('body').evaluate(el=>[...el.querySelectorAll('#audioStage,#mediaStage,.workspace,.stage-banners,.studioHome,.studioRail,#appShell,.dock-controls,#studioDialog,.studioGrid,.studioModes')].map(e=>[e.id||e.className,...['x','y','width','height'].map(k=>Math.round(e.getBoundingClientRect()[k])),e.scrollWidth]));
      console.log('StudioLayout',name,JSON.stringify(metrics));
      await page.screenshot({path:'captures/'+name+'.png'});
      const bounds=Object.fromEntries(metrics.map(([key,x,y,w,h])=>[key,{x,y,w,h}]));
      for(const key of ['studioHome','studioModes']){
        const b=bounds[key];
        if(b.y<0||b.h<16||b.y+b.h>bounds['dock-controls'].y)throw Error('Stage outside viewport: '+key);
      }
    }
    await capture('Home');
    await ui.locator('#langToggleBtn').click({timeout:5000});
    await capture('Language');
    await ui.locator('.studioRail button').last().click({timeout:5000});
    await capture('Interface');
    await page.keyboard.press('Escape');
    await ui.locator('.studioRail button').nth(5).click({timeout:5000});
    await capture('Themes');
    await page.keyboard.press('Escape');
    await ui.locator('.studioRail button').nth(4).click({timeout:5000});
    await capture('Lyrics');
    await page.setViewportSize({width:800,height:580});
    await capture('Small');
  }catch(err){console.error('StudioError',String(err));process.exitCode=1}
  finally{await browser?.close();server.close()}
});
