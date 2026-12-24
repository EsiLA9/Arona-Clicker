// Explicit author groups and story filing locations in this local fixture.
const entryId='entry.shiroko.departure';
const groups=[
  ['出发前的准备',[entryId,'shiroko.morning','shiroko.desert','shiroko.beach','shiroko.pack']],
  ['补给路线',['shop.supply','shiroko.desert','shiroko.pack']],
  ['夜间巡逻',['shiroko.patrol','shiroko.school']]
];
const filing={'shiroko.morning':'阿拜多斯篇','shiroko.desert':'阿拜多斯篇',
  'shop.supply':'阿拜多斯篇','shiroko.beach':'夏日支线','shiroko.patrol':'阿拜多斯篇'};
const entryGroups=()=>groups.filter(([name])=>state.membership.groups.includes(name));
function contextOf(row){
  const id=row[1], init=filing[id];
  const shared=entryGroups().some(([,ids])=>ids.includes(id));
  const same=!!init && activeWorlds().some(w=>w.name===init);
  return {shared,same,init,label:[shared?'同意群':'',same?(state.membership.availableInits.length?'同 Init · '+init:'适用 · '+init):init?'跨 Init · '+init:'未标明 Init'].filter(Boolean).join(' · ')};
}
function contextHint(){
  q('#context').textContent='意群 · '+(state.membership.groups.join(' / ')||'未分组')+'　Init · '+worldLabel();
  renderStoryRecent();
  const current=stories[state.story];
  const warning=q('#warning');
  warning.textContent='';
  if(!current)return;
  const {init,same}=contextOf(current);
  if(!same)warning.textContent=init?'当前剧情归入「'+init+'」，与入口的「'+worldLabel()+'」不同。请核对起始场景。':'当前剧情未标明 Init，请核对适用范围。';
}
function hideQuick(){
  quick.hidden=true;
  storyInput.setAttribute('aria-expanded','false');
}
function linkStory(row){
  remember(state.membership,'story',[row[1]]);
  entryContext.row.start=row[1];
  state.story=stories.indexOf(row);
  draw(state);
}
function matchesFor(rows,query,scope){
  const term=query.trim().toLowerCase();
  const score=row=>{
    const [name,id]=row;
    const exact=term && id.toLowerCase()===term?3:term && name.toLowerCase()===term?2:
      term && [name,id].some(x=>x.toLowerCase().startsWith(term))?1:0;
    if(rows!==stories)return exact;
    const {same,shared,init}=contextOf(row);
    return exact*100+(same?6:init?0:3)+(shared?2:0)+(row[2]==='base'?1:0);
  };
  return rows.filter(row=>{
    if(!row.slice(0,2).some(v=>v.toLowerCase().includes(term)))return false;
    if(scope==='shared')return contextOf(row).shared;
    if(scope==='same')return contextOf(row).same;
    return true;
  }).sort((a,b)=>score(b)-score(a));
}
function renderResults(host,query,{rows,current,folder,chooseRow},scope){
  const list=host.querySelector('.results');
  const matches=matchesFor(rows,query,scope);
  list.replaceChildren();
  if(!matches.length)list.textContent='没有匹配结果，原关联保持不变。';
  for(const row of matches.slice(0,4)){
    const [name,id,source,preview]=row;
    const ambiguous=rows.filter(item=>item[1]===id).length>1;
    const line=document.createElement('div');
    line.className='line';
    const info=rows===stories?contextOf(row):null;
    line.innerHTML=`<button class="result" aria-current="${current===id}">${htmlText(name)}<code>${id}</code></button>`+
      (info?`<small class="${info.same?'tag':'notice'}">${info.label}</small>`:'')+
      (ambiguous?'<small class="error">同 ID 多来源</small>':'');
    const choose=line.firstChild;
    choose.disabled=state.read || ambiguous;
    choose.onclick=()=>{
      hideQuick();
      chooseRow(row);
    };
    list.append(line);
  }
  q('#quick small[role=status]').textContent=matches.length+' 条结果 · 点击选择，或按 Enter 确认唯一全名或 ID';
}
function linkedOptions(){
  return {rows:stories,label:'关联剧情',folder:'stories',current:stories[state.story]?.[1],chooseRow:linkStory};
}
function setupStoryPicker(){
  const saved=()=>stories[state.story]?.[1]??'';
  const draft=()=>storyInput.value===saved()?'':storyInput.value;
  function suggest(){
    if(state.read)return;
    quick.hidden=false;
    storyInput.setAttribute('aria-expanded','true');
    renderResults(quick,draft(),linkedOptions());
    if(quick.getBoundingClientRect().bottom>pageScroll.getBoundingClientRect().bottom)
      quick.scrollIntoView({block:'nearest'});
  }
  function revert(){hideQuick();storyInput.value=saved()}
  storyInput.onfocus=()=>{if(!state.read)storyInput.select()};
  storyInput.onclick=suggest;
  storyInput.oninput=suggest;
  storyInput.onkeydown=e=>{
    if(e.isComposing || state.read)return;
    if(e.key==='Escape')revert();
    if(e.key!=='Enter')return;
    const term=storyInput.value.trim().toLowerCase();
    const exact=stories.filter(row=>row.slice(0,2).some(x=>x.toLowerCase()===term));
    if(exact.length===1 && stories.filter(r=>r[1]===exact[0][1]).length===1)linkStory(exact[0]);
    else{
      suggest();
      q('#quick small[role=status]').textContent=exact.length?'来源不唯一，无法回填。':'请输入完整名称或 ID，或点击候选。';
    }
  };
  q('#pick').onclick=()=>{
    const query=draft();
    revert();
    picker(query);
  };
  document.addEventListener('pointerdown',e=>{if(state&&!q('#anchor').contains(e.target))revert()});
  q('#anchor').addEventListener('focusout',e=>{
    if(e.relatedTarget && !q('#anchor').contains(e.relatedTarget))revert();
  });
}
