const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
function fixtures(dir, exe){
  const source=path.join(dir,'check.rs');
  fs.copyFileSync(path.resolve('src-tauri/src/compat.rs'),path.join(dir,'compat.rs'));
  fs.writeFileSync(source,`
mod compat;
use std::path::Path;
fn main(){
 let args=std::env::args().collect::<Vec<_>>();
 if args[3]=="stream" {
   compat::convert(Path::new("codecs"),Path::new(&args[1]),Path::new(&args[2]),"encode",None,None,true,||false).unwrap();
   return;
 }
 compat::prepare(Path::new("codecs"),Path::new(&args[1]),Path::new(&args[2]),&args[3]).unwrap();
}`);
  execFileSync('rustc',['--edition=2021',source,'-o',exe]);
  const cases={
    mp4:'libx264 aac',webm:'libvpx libopus',mkv:'mpeg4 aac',mov:'libx264 aac',m4v:'libx264 aac',
    avi:'mpeg4 mp3',ogv:'libtheora libvorbis','3gp':'libx264 aac','3g2':'libx264 aac',
    ts:'libx264 aac',mts:'libx264 aac',m2ts:'libx264 aac',flv:'flv aac',wmv:'wmv2 wmav2',
    mpg:'mpeg2video mp2',mpeg:'mpeg1video mp2'
  };
  for(const [ext,codecs] of Object.entries(cases)){
    const [video,audio]=codecs.split(' ');
    const extra=['ts','mts','m2ts'].includes(ext)?['-f','mpegts']:ext==='m4v'?['-f','mp4']:[];
    try{
      execFileSync(path.resolve('ffmpeg.exe'),['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=25','-f','lavfi','-i','sine=frequency=440:sample_rate=48000','-t','4','-c:v',video,'-pix_fmt','yuv420p','-c:a',audio,...extra,path.join(dir,'sample.'+ext)]);
    }catch(err){console.log('UnavailableFixture',ext,err.stderr?.toString().slice(-180));delete cases[ext]}
  }
  return Object.keys(cases);
}
module.exports=async function verify(page,ui,dir){
 const exe=path.join(dir,'compat-check.exe');
 const exts=fixtures(dir,exe);
 const out=path.join(dir,'converted.mp4');
 // Test the exact offline toolchain even for containers Edge plays natively.
 const compactProbe=path.resolve('codecs','ffprobe.exe');
 for(const name of exts){
   const target=path.join(dir,'encoded-'+name+'.mp4');
   execFileSync(exe,[path.join(dir,'sample.'+name),target,'encode'],{timeout:40000});
   const streams=JSON.parse(execFileSync(compactProbe,['-v','error','-show_streams','-of','json',target],{encoding:'utf8'})).streams;
   assert.ok(streams.some(s=>s.codec_name==='h264'&&s.width===320&&s.height===180),name+' missing video');
   assert.ok(streams.some(s=>s.codec_name==='aac'),name+' missing audio');
 }
 for(const [ext,codec] of [['ac3','ac3'],['dts','dca'],['flac','flac'],['opus','libopus']]){
   const input=path.join(dir,'نغمة.'+ext),target=path.join(dir,'audio-'+ext+'.mp4');
   execFileSync(path.resolve('ffmpeg.exe'),['-v','error','-f','lavfi','-i','sine=frequency=550:sample_rate=48000','-t','1','-ac','2','-strict','-2','-c:a',codec,input]);
   execFileSync(exe,[input,target,'audio'],{timeout:30000});
   assert.equal(JSON.parse(execFileSync(compactProbe,['-v','error','-show_streams','-of','json',target],{encoding:'utf8'})).streams[0].codec_name,'aac');
 }
 const multi=path.join(dir,'multi.mkv'),converted=path.join(dir,'multi.mp4'),fragmented=path.join(dir,'fragments.mp4');
 const sub=path.join(dir,'text.srt');
 fs.writeFileSync(sub,'1\n00:00:00,000 --> 00:00:01,200\nHamza caption\n');
 execFileSync(path.resolve('ffmpeg.exe'),['-v','error','-i',path.join(dir,'sample.mp4'),'-i',sub,'-map','0:v','-map','0:a','-map','0:a','-map','1:s','-c','copy',multi]);
 execFileSync(exe,[multi,converted,'convert'],{timeout:30000});
 const probe=file=>JSON.parse(execFileSync(compactProbe,['-v','error','-show_streams','-of','json',file],{encoding:'utf8'})).streams;
 assert.equal(probe(converted).filter(v=>v.codec_type==='audio').length,2);
 execFileSync(exe,[multi,fragmented,'stream'],{timeout:30000});
 assert.ok(fs.readFileSync(fragmented).includes(Buffer.from('moof')));
 const vtt=execFileSync(path.resolve('codecs','ffmpeg.exe'),['-v','error','-protocol_whitelist','file','-i',multi,'-map','0:3','-c:s','webvtt','-f','webvtt','pipe:1'],{encoding:'utf8'});
 assert.ok(vtt.includes('Hamza caption'));
 console.log('Multiple audio tracks, fragmented playback and text subtitle extraction passed');
 console.log('Offline encode and probe passed',exts.length,'video samples and 4 audio samples');
 await page.exposeFunction('prepareMedia',({path:name,action})=>{
   assert.ok(exts.includes(name));
   const input=path.join(dir,'sample.'+name);
   if(action==='info')return execFileSync(path.resolve('codecs','ffprobe.exe'),['-v','error','-show_streams','-of','json',input],{encoding:'utf8'});
   if(action==='original')return fs.readFileSync(input).toString('base64');
   assert.ok(['sound','convert','encode'].includes(action));
   if(fs.existsSync(out))fs.unlinkSync(out);
   execFileSync(exe,[input,out,action],{timeout:30000});
   console.log('Compatibility',name,action);
   return fs.readFileSync(out).toString('base64');
 });
 const body=ui.locator('body');
 await body.evaluate(()=>{
   window.sampleUrl=async(args,mime)=>{
     const raw=atob(await window.prepareMedia(args));
     const data=Uint8Array.from(raw,c=>c.charCodeAt(0));
     return URL.createObjectURL(new Blob([data],{type:mime}));
   };
   window.__TAURI__={core:{invoke:(cmd,args)=>args.action==='info'?window.prepareMedia(args):window.sampleUrl(args,'video/mp4')}};
 });
 const mime={webm:'video/webm',mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',mkv:'video/x-matroska',avi:'video/x-msvideo',ogv:'video/ogg','3gp':'video/3gpp','3g2':'video/3gpp2',flv:'video/x-flv',wmv:'video/x-ms-wmv',mpg:'video/mpeg',mpeg:'video/mpeg'};
 let count=0;
 for(const ext of exts){
   const result=await body.evaluate(async(el,{ext,mime})=>{
     const p=document.getElementById('mediaEngine');
     const raw=await window.sampleUrl({path:ext,action:'original'},mime);
     const name='This is a long track title for queue scrolling without any jumping or reverse motion.'+ext;
     const row={fileUrl:raw,name,fullPath:ext,kind:'video',ext,size:500000,folderPath:'test',key:name};
     await window.playerUITestOpen([row,{...row,key:'z',name:'z.'+ext,fullPath:'z'}]);
     let valid=false,visible=false,painted=0,rect=p.getBoundingClientRect(),previous=-1;
     const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
     for(let i=0;i<110;i++){
       await new Promise(r=>setTimeout(r,95));
       if(p.readyState<2||p.seeking||p.videoWidth!==320||p.videoHeight!==180||p.getVideoPlaybackQuality().totalVideoFrames===0)continue;
       valid=true;
       rect=p.getBoundingClientRect();
       const hits=document.elementsFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
       ctx.drawImage(p,0,0,12,12);
       const pixels=ctx.getImageData(0,0,12,12).data;
       if(rect.width>100&&rect.height>100&&hits.includes(p)&&pixels.some((v,k)=>k%4!==3&&v>48)&&p.currentTime>previous+.04){
         previous=p.currentTime;
         if(++painted>=2){visible=true;break}
       }
     }
     return {valid,visible,painted,direct:p.currentSrc===raw,width:Math.round(rect.width),height:Math.round(rect.height),error:p.error?.message};
   },{ext,mime:mime[ext]||'video/mp2t'});
   console.log('Frames',ext,JSON.stringify(result));
   if(result.valid&&result.visible)count++;
   if(ext==='mp4'){
     await page.screenshot({path:'captures/Video.png'});
     await ui.locator('[data-drawer="queue"].playerUIBtn').click();
     await ui.locator('.track-row.is-active .playerUITicker[data-repeat]').first().waitFor({timeout:4000});
     assert.equal(await ui.locator('.track-row:not(.is-active) .playerUITicker[data-repeat]').count(),0);
     await page.screenshot({path:'captures/Queue.png'});
     const timing=await ui.locator('.track-row.is-active .playerUITicker').evaluate(t=>{
       const css=getComputedStyle(t);return [css.animationDirection,css.animationTimingFunction,css.animationIterationCount,parseFloat(css.animationDuration)]});
     assert.deepEqual(timing.slice(0,3),['normal','linear','infinite']);assert.ok(timing[3]>8 && timing[3]<=40);
     console.log('Continuous title',timing);
     const fav=ui.locator('.playerUIRail [data-drawer=favorites]');
     const queue=ui.locator('.playerUIRail [data-drawer=queue]');
     const rows=ui.locator('#playlistList .track-row');
     assert.equal(await rows.count(),2);
     await fav.click();
     assert.equal(await rows.count(),0);
     assert.ok(await ui.locator('#playlistList .no-results').isVisible());
     await queue.click();
     assert.equal(await rows.count(),2);
     await rows.first().locator('.track-star-btn').click();
     await fav.click();
     assert.equal(await rows.count(),1);
     await queue.click();
     assert.equal(await rows.count(),2);
     console.log('Favorites isolated from queue');
     await ui.locator('[data-drawer="queue"].playerUIBtn').click();
     await ui.locator('#langToggleBtn').click();
     assert.equal(await ui.locator('#resumeBanner').isVisible(),false);
   }
 }
 console.log('DecodedVideo',count,'of',exts.length);
 assert.equal(count,exts.length);
 assert.equal(count,16);
 await page.reload();
 await ui.locator('.playerUIRail').waitFor();
 const resume=ui.locator('#resumeBanner');
 await resume.waitFor({state:'visible',timeout:5000});
 const before=await ui.locator('#mediaStage').boundingBox();
 await ui.locator('#dismissResumeBtn').click();
 await ui.locator('#langToggleBtn').click();
 await body.evaluate(()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'))});
 assert.equal(await resume.isVisible(),false);
 assert.deepEqual(await ui.locator('#mediaStage').boundingBox(),before);
 console.log('Resume once and overlay size passed');
};
