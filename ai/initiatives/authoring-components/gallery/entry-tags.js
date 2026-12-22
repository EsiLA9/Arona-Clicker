const tagNames={school:'学院',story:'剧情',event:'活动',route:'路线',abydos:'阿拜多斯',daily:'日常',main:'主线',summer:'夏日',supply:'补给'};
const glyphs={
  group:'M3 4h7v6H3z M14 4h7v6h-7z M8 15h8v6H8z M6 10v3h12v-3 M12 13v2',
  init:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20 M12 2q-9 10 0 20 9-10 0-20',
  tag:'M3 4h9l9 9-8 8-10-10z M8 8h1v1H8z',
  owner:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 8 0 0 1 16 0',
  story:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15'
};
function remember(m,key,added){
  m.recent[key]=[...new Set([...added.slice().reverse(),...m.recent[key]])].slice(0,12);
}
function mini(key,id,name,action,recent=false){
  const card=document.createElement(recent?'button':'span');
  card.className='mini-tag';
  card.dataset.family=key==='tag'?id.split('/')[0]:key;
  card.title=key==='tag'?'base:'+id:id;
  card.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[key]+'"/></svg><span></span>';
  card.lastChild.textContent=name;
  if(recent){
    card.onclick=action;
    card.append(key==='owner'||key==='story'?'↗':'＋');
  }else if(!state.read){
    const remove=document.createElement('button');
    remove.textContent='×';
    remove.setAttribute('aria-label','移除 '+name);
    remove.onclick=action;
    card.append(remove);
  }
  return card;
}
function recentCards(host,key,ids,name,choose){
  host.replaceChildren();
  if(state.read||!ids.length)return;
  const label=document.createElement('small');
  label.textContent='最近使用';
  host.append(label);
  for(const id of ids.slice(0,3))host.append(mini(key,id,name(id),()=>choose(id),true));
}
function renderStoryRecent(){
  const lookup=id=>stories.find(r=>r[1]===id);
  const ids=state.membership.recent.story.filter(id=>stories.filter(r=>r[1]===id).length===1&&lookup(id)!==stories[state.story]);
  recentCards(q('#storyRecent'),'story',ids,id=>{const row=lookup(id),info=contextOf(row);return row[0]+(info.same?'':info.init?' · 跨 Init':' · 未标明 Init')},id=>linkStory(lookup(id)));
}
function renderNaviFields(m,required){
  const tags=()=>m.tags.map(path=>path.join('/'));
  const pretty=path=>path.split('/').map(s=>tagNames[s]||s).join(' / ');
  mount('group','意群',()=>groups.map(g=>g[0]),()=>m.groups,ids=>m.groups=ids,id=>id);
  mount('init','适用 Init · 不选时通用',()=>worlds.map(w=>w.id),()=>m.availableInits,ids=>{m.availableInits=ids;renderLocations();document.dispatchEvent(new Event('entrydraw'))},id=>worlds.find(w=>w.id===id).name);
  mount('tag','标签',()=>[...new Set([...tagLibrary,...tags(),...m.recent.tag])],tags,ids=>m.tags=ids.map(t=>t.split('/')),pretty);
  if(q('#ownerField'))mount('owner',required?'归属角色 · 必选':'归属角色 · 可选',()=>refs.variant.map(r=>r[1]),()=>m.owner?[m.owner]:[],ids=>m.owner=ids[0]||'',id=>refs.variant.find(r=>r[1]===id)[0]);
  function mount(key,title,catalog,selected,write,name){
    const host=q('#'+key+'Field'),single=key==='owner',isTag=key==='tag';
    host.className='tag-field';
    host.innerHTML=`<label for="${key}Input">${title}</label>
      <div class="line"><input id="${key}Input" autocomplete="off" placeholder="${isTag?'搜索或输入层级路径':'输入名称或 ID'}"><button id="${key}Pick">${state.read?'高级查阅…':'高级选择…'}</button></div>
      <div id="${key}Quick" class="auto-list" hidden></div><small class="error" role="status"></small>
      <div class="taglist"></div><div class="recent"></div>`;
    const input=host.querySelector('input'),list=host.querySelector('.auto-list'),error=host.querySelector('.error');
    const matches=term=>catalog().filter(id=>[name(id),id].some(v=>v.toLowerCase().includes(term.trim().toLowerCase().replace(/^base:/,''))));
    function refresh(){
      const ids=selected(),cards=host.querySelector('.taglist');
      cards.replaceChildren();
      for(const id of ids)cards.append(mini(key,id,name(id),()=>commit(ids.filter(t=>t!==id))));
      if(!ids.length)cards.textContent=key==='init'?'全部世界线':single?'无归属':'';
      error.textContent=single&&required&&!ids.length?'好感触发需要归属角色':'';
      recentCards(host.querySelector('.recent'),key,m.recent[key].filter(id=>!ids.includes(id)&&catalog().includes(id)),name,add);
    }
    function commit(ids){
      if(state.read)return;
      const before=selected();
      remember(m,key,ids.filter(id=>!before.includes(id)));
      write(ids);
      input.value=m.drafts[key]='';
      list.hidden=true;
      refresh();overview();
    }
    function add(id){
      if(isTag&&!/^[a-z0-9_-]+(\/[a-z0-9_-]+)*$/.test(id)){error.textContent='路径使用小写字母、数字、短横线、下划线，用 / 分层。';return}
      if(selected().includes(id)){error.textContent='已选中该项。';return}
      commit(single?[id]:[...selected(),id]);
    }
    function suggest(){
      list.replaceChildren();
      list.hidden=false;
      for(const id of matches(input.value)){
        const row=document.createElement('button');
        row.className='result';
        row.disabled=selected().includes(id);
        row.textContent=name(id)+(row.disabled?' · 已选':'');
        if(name(id)!==id){
          const code=document.createElement('code');
          code.textContent=isTag?'base:'+id:id;
          row.append(code);
        }
        row.onclick=()=>add(id);
        list.append(row);
      }
      if(!list.childElementCount)list.textContent=isTag?'按 Enter 添加新路径':'无匹配结果';
      list.scrollIntoView({block:'nearest'});
    }
    input.value=m.drafts[key]||'';
    input.onclick=suggest;
    input.oninput=()=>{m.drafts[key]=input.value;error.textContent='';suggest()};
    input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Escape')list.hidden=true;
      if(e.key!=='Enter')return;
      const raw=input.value.trim(),id=catalog().find(t=>name(t)===raw||t===raw);
      if(id||isTag)add(id||raw.replace(/^base:/,''));
      else error.textContent='请输入完整名称或 ID，或点击候选。';
    };
    host.querySelector('.line button').onclick=()=>{
      list.hidden=true;
      openCollection({key,title,single,isTag,query:input.value,catalog,selected,name,matches,commit});
    };
    refresh();
  }
}
document.addEventListener('pointerdown',e=>{
  document.querySelectorAll('.auto-list').forEach(list=>{if(!list.parentElement.contains(e.target))list.hidden=true});
});