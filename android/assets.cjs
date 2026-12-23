// Follow only the mobile entry's static local imports. Never pack desktop/player-app or the tab shell.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const out = path.join(__dirname,'build','mobile');
const assets = path.join(out,'assets');
fs.rmSync(out,{recursive:true,force:true});
function copy(from,to=from) {
  const target=path.join(assets,to);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.cpSync(path.join(root,from),target,{recursive:true});
}
const seen=new Set();
function visit(file){
  if(seen.has(file))return;
  if(!/^js\/[\w/-]+\.js$/.test(file))throw Error('Invalid UI dependency '+file);
  seen.add(file);
  copy(file);
  const js=fs.readFileSync(path.join(root,file),'utf8');
  for(const [,spec] of js.matchAll(/^\s*(?:import|export)\s+(?:[^;'"]*?\s+from\s*)?['"]([^'"]+)['"]/gm)){
    visit(path.posix.join(path.posix.dirname(file),spec));
  }
}
visit('js/android/app.js');
copy('android/ui','.');
copy('css/materials.css');
copy('public/brand','brand');
copy('public/fonts','fonts');
copy('desktop/assets/icon.png','../res/drawable-nodpi/ic_hamza.png');
console.log('Android assets:',seen.size,'modules');
