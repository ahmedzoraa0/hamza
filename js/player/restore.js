// Compare Windows drive paths, UNC shares and extended paths without changing what is passed to native APIs.
export function pathKey(raw){
  let s=String(raw||'').trim().replaceAll('/','\\');
  if(/^\\\\\?\\UNC\\/i.test(s))s='\\\\'+s.slice(8);
  else if(/^\\\\\?\\[A-Za-z]:\\/.test(s))s=s.slice(4);
  return s.toLowerCase();
}
function mediaRows(entries){return entries.filter(r=>r&&r.fullPath&&(r.kind==='video'||r.kind==='audio'))}
export async function resolveSaved(pl,bridge,ask){
  const meta=Array.isArray(pl.trackMeta)?pl.trackMeta.filter(Boolean):[];
  const paths=Array.isArray(pl.nativeFilePaths)?pl.nativeFilePaths.filter(Boolean):[];
  const lookup=new Map(meta.map(m=>[pathKey(m.fullPath),m]));
  const slots=paths.length>=meta.length&&paths.length?paths.map(fullPath=>({...lookup.get(pathKey(fullPath)),fullPath})):meta;
  const wanted=[...new Set(slots.map(x=>x.fullPath).filter(Boolean))];
  const found=[];
  for(let i=0;i<wanted.length;i+=900){
    const result=await bridge.inspectPaths(wanted.slice(i,i+900));
    found.push(...mediaRows(result?.entries||[]));
  }
  const byPath=new Map(found.map(r=>[pathKey(r.fullPath),r]));
  const ordered=slots.map(t=>byPath.get(pathKey(t.fullPath)));
  const missing=ordered.filter(x=>!x).length;
  let selectedFolder;
  if(missing&&await ask(missing)){
    const folder=await bridge.selectFolder();
    if(folder?.entries?.length){
      selectedFolder=folder.folderPath;
      const pool=mediaRows(folder.entries);
      const candidates=new Map();
      for(const item of pool){
        const leaf=item.name.toLowerCase();
        if(!candidates.has(leaf))candidates.set(leaf,[]);
        candidates.get(leaf).push(item);
        byPath.set(pathKey(item.fullPath),item);
      }
      // Resolve exact paths first, even when a similarly named item occurs earlier.
      slots.forEach((t,i)=>{ordered[i]??=byPath.get(pathKey(t.fullPath))});
      const taken=new Set(ordered.filter(Boolean).map(x=>pathKey(x.fullPath)));
      const pending=new Map();
      const leafOf=t=>String(t.name||pathKey(t.fullPath).split('\\').pop()).toLowerCase();
      slots.forEach((t,i)=>{
        if(ordered[i])return;
        const key=leafOf(t);
        if(!pending.has(key))pending.set(key,[]);
        pending.get(key).push(t);
      });
      slots.forEach((t,i)=>{
        if(ordered[i])return;
        const leaf=leafOf(t);
        if(!leaf)return;
        const hits=(candidates.get(leaf)||[]).filter(x=>!taken.has(pathKey(x.fullPath))&&(!t.size||x.size===t.size));
        const match=hits.length===1&&pending.get(leaf).filter(x=>!x.size||x.size===hits[0].size).length===1?hits[0]:null;
        if(match){ordered[i]=match;taken.add(pathKey(match.fullPath))}
      });
    }
  }
  const rows=[];
  ordered.forEach((r,i)=>{if(r)rows.push({...r,savedKey:slots[i].key||'',savedIndex:i,duration:r.duration||slots[i].duration||null})});
  return {rows,missing:slots.length-rows.length,selectedFolder};
}
