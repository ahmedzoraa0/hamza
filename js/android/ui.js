const paths={
  library:'M4 4v16M9 4v16M14 5l5-1 3 15-5 1z',
  queue:'M3 5h18M3 11h11M3 17h8M17 13l5 3.5-5 3.5z',
  theme:'M12 3a9 9 0 1 0 0 18c4 0-1-6 3-6h3a4 4 0 0 0 3-5c-1-4-5-7-9-7zM7 12h.4M9 8h.4M14 7h.4M17 10h.4',
  settings:'M10 2h4l.6 2.6 2.2 1.3 2.6-.7 2 3.6-2 2v2.4l2 2-2 3.6-2.6-.7-2.2 1.3L14 22h-4l-.6-2.6-2.2-1.3-2.6.7-2-3.6 2-2v-2.4l-2-2 2-3.6 2.6.7 2.2-1.3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  add:'M12 4v16M4 12h16', close:'M6 6l12 12M6 18 18 6', down:'M5 9l7 7 7-7', up:'M5 15l7-7 7 7',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  more:'M12 5h.1M12 12h.1M12 19h.1', check:'M4 12l5 5L20 6',
  folder:'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18',
  audio:'M9 17V5l11-2v12M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  video:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM10 9v6l5-3z',
  phone:'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2',
  play:'M7 4.5Q7 3 8.5 4L20 11Q21 12 20 13L8.5 20Q7 21 7 19.5Z', pause:'M6 5h4v14H6zM14 5h4v14h-4z',
  next:'M5 5v14l11-7zM18 5h1v14h-1z',prev:'M19 5v14L8 12zM5 5h1v14H5z',
  plus:'M14 2l4 3-4 3M18 5H9a8 8 0 1 0 9 14M13 11v6M10 14h6',
  minus:'M10 2L6 5l4 3M6 5h9a8 8 0 1 1-9 14M8 14h6',
  repeat:'M16 2l3 3-3 3M19 5H7a4 4 0 0 0-4 4v3M8 22l-3-3 3-3M5 19h12a4 4 0 0 0 4-4v-3',
  shuffle:'M3 6h3c5 0 7 12 12 12h3M18 15l3 3-3 3M3 18h3c2 0 3-2 4-3M14 9c1-2 2-3 4-3h3M18 3l3 3-3 3',
  heart:'M12 21 4 13C-2 6 7 0 12 7c5-7 14-1 8 6z',
  history:'M3 10a9 9 0 1 1 2 8M3 4v6h6M12 7v5l4 2',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  mark:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-5-6 5z',
  lyrics:'M4 5h16M4 10h12M4 15h16M4 20h9', eq:'M5 4v9m0 4v3M12 4v3m0 4v9M19 4v7m0 4v5M3 15h4M10 9h4M17 13h4',
  cc:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2zM10 10c-5-3-5 7 0 4M17 10c-5-3-5 7 0 4',
  pip:'M5 19H3V5h18v3M11 12h10v7H11z', full:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  exit:'M4 9h5V4M15 4v5h5M20 15h-5v5M9 20v-5H4',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  moon:'M21 14a9 9 0 0 1-11-11 9.3 9.3 0 1 0 11 11z',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4', upload:'M12 15V3M7 8l5-5 5 5M4 16v4h16v-4',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v6M12 7v.3',
  cast:'M3 9V5h18v14h-6M3 13q6 0 6 6M3 17q2 0 2 2', rotate:'M3 8V3m0 5h5M3 8a9 9 0 1 1 0 8',
  delete:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  volume:'M4 9h4l5-4v14l-5-4H4zM16 9q3 3 0 6M19 6q6 6 0 12',
  back:'M15 5l-7 7 7 7', edit:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4'
};
export const $=id=>document.getElementById(id);
export const el=(tag,host,cls='',text)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  host?.append(node);return node;
};
export function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.dataset.icon=name;path.setAttribute('d',paths[name]||paths.info);
  svg.append(path);return svg;
}
export const tr=(ar,en)=>document.documentElement.lang==='ar'?ar:en;
export function button(host,name,label,action,cls='icon'){
  const b=el('button',host,cls);
  b.type='button';b.setAttribute('aria-label',label);
  if(name)b.append(icon(name));
  if(cls!=='icon')el('span',b,'',label);
  b.onclick=action;
  return b;
}
export function row(host,name,label,action,hint){
  const b=button(host,name,label,action,'row');
  if(hint!=null)el('small',b,'',hint);
  return b;
}
export function toggle(host,label,value,change){
  const r=el('label',host,'row');
  el('span',r,'',label);
  const input=el('input',r);input.type='checkbox';input.checked=value;
  input.onchange=()=>change(input.checked);return input;
}
export function slider(parent,label,value,min,max,step,change,unit=''){
  const wrap=el('label',parent,'slider');
  el('span',wrap,'',label);
  const output=el('output',wrap);
  const input=el('input',wrap);input.type='range';input.dir='ltr';
  Object.assign(input,{min,max,step,value});
  input.setAttribute('aria-label',label);
  function draw(){
    output.textContent=Number(input.value)+unit;
    progress(input);
  }
  draw();input.oninput=()=>{draw();change(Number(input.value))};
  return input;
}
export function progress(input){
  input.style.setProperty('--pct',100*(input.value-input.min)/(input.max-input.min||1)+'%');
}
export function select(parent,label,choices,value,change){
  const wrap=el('div',parent,'choices');
  if(label)el('h3',wrap,'',label);
  const list=el('div',wrap,'segments');
  for(const [key,text] of choices){
    const b=button(list,null,text,()=>{
      for(const n of list.children)n.setAttribute('aria-pressed',n===b);
      change(key);
    },'chip');
    b.setAttribute('aria-pressed',value===key);
  }
  return list;
}

const dialog=$('drawer'), stack=[];
let timer, guard=0, drag;
export function notice(text){
  const n=$('notice');
  (dialog.open?dialog:document.body).append(n);
  n.textContent=text;n.hidden=false;clearTimeout(timer);
  timer=setTimeout(()=>n.hidden=true,3000);
}
export function sheet(title,render,replace=false){
  if(replace)stack.pop();
  stack.push({title,render});draw();
}
function draw(){
  const {title,render}=stack.at(-1),bar=$('handle'),box=$('sheet');
  bar.replaceChildren(); box.replaceChildren();box.scrollTop=0;
  if(stack.length>1)button(bar,'back',tr('رجوع','Back'),dismiss);
  el('h2',bar,'',title).id='heading';
  button(bar,'close',tr('إغلاق','Close'),closeAll);
  render(box);
  if(!dialog.open)dialog.showModal();
  bar.querySelector('button')?.focus({preventScroll:true});
}
export function closeAll(){stack.length=0;dialog.close();$('sheet').replaceChildren();$('notice').hidden=true}
export function dismiss(){if(!stack.length)return false;stack.pop();if(stack.length)draw();else closeAll();return true}
export function confirmAction(title,action){
  sheet(title,box=>{
    button(box,'check',tr('تأكيد','Confirm'),()=>{closeAll();action()},'primary');
    row(box,'close',tr('إلغاء','Cancel'),dismiss);
  });
}
dialog.oncancel=e=>{e.preventDefault();dismiss()};
dialog.onclick=e=>{
  if(e.target===dialog&&e.clientY<dialog.getBoundingClientRect().top&&performance.now()>guard)closeAll();
};
$('handle').onpointerdown=e=>{
  if(e.target.closest('button'))return;
  drag=e.clientY;e.currentTarget.setPointerCapture(e.pointerId);
};
$('handle').onpointermove=e=>{
  if(drag!=null)dialog.style.transform='translateY('+Math.max(0,e.clientY-drag)+'px)';
};
$('handle').onpointerup=e=>{if(drag!=null&&e.clientY-drag>70)closeAll();drag=null;dialog.style.transform=''};
$('handle').onpointercancel=()=>{drag=null;dialog.style.transform=''};
export function hold(b,action){
  let t,x,y,opened=false;
  b.onpointerdown=e=>{
    if(!e.isPrimary)return;
    opened=false;x=e.clientX;y=e.clientY;
    t=setTimeout(()=>{opened=true;guard=performance.now()+650;action()},490);
  };
  b.onpointermove=e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>9)clearTimeout(t)};
  b.onpointercancel=b.onpointerleave=b.onpointerup=()=>clearTimeout(t);
  b.addEventListener('click',e=>{if(opened){opened=false;e.stopImmediatePropagation();e.preventDefault()}},true);
}
