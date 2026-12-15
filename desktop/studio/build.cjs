// Keep all generated Windows overrides outside the shared source tree.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const desktop=path.resolve(__dirname,'..');
const root=path.join(desktop,'target','studio-work');
const work=path.join(root,'desktop');
const run=(script,...args)=>execFileSync(process.execPath,[script,...args],{cwd:work,stdio:'inherit'});
const mode=process.argv[2]||'build';
if(!['build','dev','check'].includes(mode))throw Error('Unknown Studio command');
if(mode!=='check'&&!['ffmpeg.exe','ffprobe.exe'].every(name=>fs.existsSync(path.join(desktop,'codecs',name))))
  throw Error('Extract Windows-shared-tools from the Studio workflow into desktop/codecs first.');
fs.mkdirSync(work,{recursive:true});
function sync(part){
  const dest=path.join(work,part);
  fs.rmSync(dest,{recursive:true,force:true});
  fs.cpSync(path.join(desktop,part),dest,{recursive:true,filter:p=>!['node_modules','target','gen','.git'].includes(path.basename(p))});
}
for(const part of ['../index.html','../js','../css','../public','src-tauri','scripts','studio','assets','package.json'])sync(part);
if(mode==='check')fs.mkdirSync(path.join(work,'codecs'),{recursive:true});else sync('codecs');
if(!fs.existsSync(path.join(work,'node_modules')))fs.symlinkSync(path.join(desktop,'node_modules'),path.join(work,'node_modules'),'junction');
run('scripts/prepare-ci.cjs');
run('studio/prepare.cjs');
run('studio/regression.cjs');
if(mode!=='check'){
  execFileSync(mode==='build'?'tauri build --bundles nsis':'tauri dev',{cwd:work,stdio:'inherit',shell:true});
}
