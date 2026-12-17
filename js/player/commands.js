// Translate menu entries into settings actions without copying handlers or command lists.
const $=id=>document.getElementById(id);
const byMenu=key=>document.querySelector('#menuBar [data-i18n="menu'+key+'"]')?.nextElementSibling;
const existing={
  'open-themes':'setOpenThemesBtn',
  'open-subtitle-style':'setOpenSubStyleBtn',
  'check-updates':'setCheckUpdatesBtn',
  historyPauseMenuBtn:'setHistoryRecToggle'
};

export function menuCommands({api,node,button,tr,panel,key,extra,close}){
  const menu=byMenu(key);
  if(!menu)return;
  const label=el=>{
    const caption=(el.querySelector('.menu-action-label')||el).textContent.trim();
    const shortcut=el.querySelector('.menu-shortcut')?.textContent.trim();
    return shortcut&&caption.endsWith('('+shortcut+')')?caption.slice(0,-shortcut.length-2).trim():caption;
  };
  const group=node('div',extra,null,'settingsCommands');
  const children=[];
  const direct=[];
  function item(source,list){
    const cmd=source.dataset.cmd||source.dataset.playerUi||source.id;
    if(source.hidden||cmd==='open-settings')return;
    const name=cmd||Object.entries(source.dataset).map(([k,v])=>k+'='+v).join();
    if(existing[cmd]){
      const el=$(existing[cmd]);
      if(el&&panel.contains(el)){el.dataset.uses=name;return}
    }
    const b=button(list,label(source),()=>{
      if(source.disabled||source.hidden)return;
      close();source.click();
    },'settingsAction');
    b.dataset.uses=name;
    b.disabled=source.disabled;
    const shortcut=source.querySelector('.menu-shortcut')?.textContent.trim();
    if(shortcut)node('kbd',b,shortcut);
    if(source.hasAttribute('aria-checked')){
      b.setAttribute('role','switch');b.setAttribute('aria-checked',source.getAttribute('aria-checked'));
      node('small',b,source.getAttribute('aria-checked')==='true'?tr('مفعّلة','On'):tr('متوقفة','Off'));
    }
    if(source.classList.contains('is-checked'))b.classList.add('currentOption');
    if(['Focus mode','Cinema mode'].includes(cmd)){
      const active=document.documentElement.classList.contains(cmd==='Focus mode'?'focusMode':'cinemaMode');
      b.setAttribute('aria-pressed',String(active));
      node('small',b,active?tr('مفعّل','On'):tr('متوقف','Off'));
    }
    if(source.classList.contains('menu-action-danger')||cmd==='clear-queue')b.classList.add('careful');
  }
  for(const el of menu.children){
    if(el.classList.contains('menu-action'))direct.push(el);
    if(el.classList.contains('menu-sub'))children.push(el);
  }
  for(const el of direct)item(el,group);
  if(!group.children.length)group.remove();
  for(const sub of children){
    const trigger=sub.querySelector('.menu-sub-trigger');
    const section=node('details',extra,null,'commandGroup');
    const summary=node('summary',section,label(trigger));
    const list=node('div',section,null,'settingsCommands');
    if(sub.id==='mediaRecentSubmenu'){
      const history=node('div',section,null,'settingsHistory');
      function populate(){
        api.library()?.renderHistory();
        history.replaceChildren();
        const entries=$('recentHistoryList');
        for(const row of entries.children){
          if(!row.classList.contains('menu-recent-row')){
            node('small',history,row.textContent);continue;
          }
          const line=node('div',history,null,'settingsHistoryLine');
          button(line,row.querySelector('.menu-recent-title').textContent,()=>{close();row.click()},'settingsAction');
          const remove=row.querySelector('.menu-recent-remove');
          const del=button(line,'×',()=>{remove.click();populate()},'settingsAction');
          del.setAttribute('aria-label',del.title=remove.title);
        }
        const clear=$('historyClearMenuBtn');
        const link=list.querySelector('[data-uses=historyClearMenuBtn]');
        if(link)link.disabled=clear.disabled;
      }
      section.ontoggle=()=>{if(section.open)populate()};
    }
    for(const source of sub.querySelectorAll('.menu-sub-panel .menu-action')){
      item(source,list);
      if(source.classList.contains('is-checked')&&!source.id)node('small',summary,label(source));
    }
  }
}
