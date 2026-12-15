const host=()=>document.fullscreenElement||document.webkitFullscreenElement||
  document.querySelector('#mediaStage.is-pseudo-fullscreen')||document.body;
const ar=()=>document.documentElement.lang==='ar';
const current=()=>document.querySelector('dialog.studioQuestion[open]');
export function ask(message,ok='',notice=false){
  return new Promise(resolve=>{
    const previous=document.activeElement;
    const dialog=document.createElement('dialog');
    dialog.className='studioQuestion';
    dialog.setAttribute('role','alertdialog');
    dialog.setAttribute('aria-label',ar()?'همزة':'Hamza');
    const name=document.createElement('strong');
    name.textContent=ar()?'همزة':'Hamza';
    const copy=document.createElement('p');
    copy.textContent=message;copy.dir='auto';copy.id='message-'+crypto.randomUUID();
    dialog.setAttribute('aria-describedby',copy.id);
    const row=document.createElement('footer');
    const add=(caption,value)=>{
      const b=document.createElement('button');b.type='button';b.className='studioBtn';
      b.textContent=caption;b.dataset.answer=value;b.onclick=()=>dialog.close(value);row.append(b);
      return b;
    };
    if(!notice)add(ar()?'إلغاء':'Cancel','cancel').autofocus=true;
    add(ok||(ar()?'متابعة':'Continue'),'accept');
    dialog.append(name,copy,row);host().append(dialog);
    dialog.addEventListener('click',e=>{e.stopPropagation();if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close('cancel');
    }});
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    dialog.addEventListener('close',()=>{
      dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});
      resolve(dialog.returnValue==='accept');
    },{once:true});
    dialog.showModal();
  });
}
export function warn(message){return ask(message,ar()?'إغلاق':'Close',true)}
export function mountWindows(){
  const layers=[...document.querySelectorAll('.modal-backdrop,#studioDialog')];
  const positions=new Map(layers.map(el=>{
    const marker=document.createComment('dialog anchor');el.before(marker);return [el,marker]
  }));
  function move(){
    const parent=host();
    for(const layer of layers){
      const marker=positions.get(layer);
      if(layer.parentNode===(parent===document.body?marker.parentNode:parent))continue;
      const wasOpen=layer.open===true,focused=layer.contains(document.activeElement)?document.activeElement:null;
      if(wasOpen)layer.close();
      if(parent===document.body)marker.after(layer);else parent.append(layer);
      if(wasOpen)layer.showModal();
      focused?.focus({preventScroll:true});
    }
    const pending=current();
    if(pending&&pending.parentNode!==parent)pending.close('cancel');
  }
  document.addEventListener('aaz-fullscreen-state',move);
  document.addEventListener('fullscreenchange',move);
  move();
  const modal=document.getElementById('subtitleModal');
  new MutationObserver(()=>{
    if(!modal.hidden)document.getElementById('closeSubtitleModalBtn').focus({preventScroll:true});
  }).observe(modal,{attributes:true,attributeFilter:['hidden']});
}
// Delay the single action until a possible second click. Keyboard and
// modified clicks do not need to wait for the pointer gesture.
export function dualAction(button,single,double){
  let timer;
  const cancel=()=>{clearTimeout(timer);timer=null};
  button.addEventListener('click',e=>{
    e.stopPropagation();
    if(!e.detail||e.shiftKey){cancel();single(e);return}
    if(e.detail>1){cancel();return}
    cancel();timer=setTimeout(()=>{cancel();single(e)},350);
  });
  button.addEventListener('dblclick',e=>{
    e.preventDefault();e.stopPropagation();cancel();double();
  });
  window.addEventListener('pagehide',cancel);
  document.getElementById('mediaEngine')?.addEventListener('loadstart',cancel);
}
