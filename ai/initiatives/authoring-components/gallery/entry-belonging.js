const worlds=[{id:'r',name:'Kivotos-R'},{id:'if',name:'千禧 IF'},{id:'abydos',name:'阿拜多斯篇'},{id:'summer',name:'夏日支线'}];
const tagLibrary=['school/millennium','school/abydos','story/daily','story/main','event/summer','route/supply'];
function initialMembership(){
  return {
    groups:groups.filter(([,members])=>members.includes(entryId)).map(([name])=>name),
    availableInits:['abydos'],owner:'shiroko.default',
    tags:[['school','abydos'],['story','daily']],
    placements:{r:{},if:{},abydos:{hierarchyString:'角色剧情/砂狼白子',order:2},summer:{}},
    profile:0,cache:{},drafts:{},recent:{group:['补给路线','夜间巡逻'],init:['summer'],tag:['event/summer','story/main','route/supply'],owner:['hoshino.default','shiroko.cycling'],story:['shiroko.desert','shop.supply']},legacy:false
  };
}
function activeWorlds(){
  const ids=state.membership.availableInits;
  return worlds.filter(w=>!ids.length||ids.includes(w.id));
}
function worldLabel(){
  return state.membership.availableInits.length?activeWorlds().map(w=>w.name).join(' / '):'全部世界线';
}
function membershipSummary(){
  const m=state.membership;
  const owner=refs.variant.find(r=>r[1]===m.owner)?.[0]||'无归属';
  const box=q('#overview');
  box.innerHTML=pair('入口预设',profiles[m.profile])+(m.profile===3?'':pair('归属角色',owner))+pair('适用 Init',worldLabel())+
    pair('意群',m.groups.join(' / ')||'未分组')+pair('标签',m.tags.length+' 条')+
    pair('完成策略',state.values.strategy)+pair('重读',state.values.replay)+heading('展示路径');
  for(const w of activeWorlds()){
    const row=document.createElement('div'),p=m.placements[w.id];
    row.className='call';
    row.innerHTML='<small>'+w.name+'</small><code></code>';
    row.lastChild.textContent=(p.hierarchyString||p.directoryId||'自动推断')+(p.order!=null?' · 序号 '+p.order:'');
    box.append(row);
  }
}
// UI presets only. Activation remains the runtime discriminator.
const profiles=['自由配置','角色故事 · 好感','偶发故事','主线故事'];
const presetKinds=[null,'好感触发','随机抽取','主动接取'];
const cachedFields=['kind','when','level','before','weight','repeat','cooldown','fallback','area','interrupt','leave','lock'];
function changeProfile(index){
  const m=state.membership,v=state.values;
  m.cache[m.profile]={owner:m.owner,values:Object.fromEntries(cachedFields.filter(k=>k in v).map(k=>[k,v[k]]))};
  for(const key of cachedFields)delete v[key];
  const saved=m.cache[index];
  delete m.cache[index];
  Object.assign(v,saved?.values??{kind:presetKinds[index]});
  if(entryContext.pool&&(!v.kind||v.kind===channels[0]))v.kind=channels[1];
  m.owner=saved?.owner??(index===1?m.owner:'');
  m.profile=index;
  details();
  q('#profile').focus({preventScroll:true});
}
function renderMembership(){
  const m=state.membership,host=q('#belonging');
  const required=state.values.kind==='好感触发';
  host.innerHTML=heading('入口配置')+
    `<div class="ownership">
    <div class="fields">
      <label>入口类型<select id="profile">${profiles.map(name=>'<option>'+name+'</option>').join('')}</select></label>
      <label>来源文件<code class="origin">${entryContext.row.pack} / entries.json</code></label>
    </div>
    <div class="fields choice-grid">
      <div id="groupField"></div><div id="initField"></div>
      <div id="tagField"></div>${m.profile===3?'':'<div id="ownerField"></div>'}
    </div>
    <div class="locations"></div>
    <details ${m.legacy?'open':''}><summary>旧编排</summary>`+
    fields(field('category','分类','角色剧情'),field('part','篇','阿拜多斯'),field('chapter','章','出发之前'),num('legacyOrder','旧排序',2))+
    '</details></div>';
  const legacy=host.querySelector('details');
  legacy.ontoggle=()=>{if(legacy.isConnected)m.legacy=legacy.open};
  q('#profile').selectedIndex=m.profile;
  if(entryContext.pool){
    q('#profile').options[3].disabled=true;
    q('#profile').title='先移出抽取池，再切换为主动入口';
  }
  q('#profile').onchange=e=>changeProfile(e.target.selectedIndex);
  renderNaviFields(m,required);
  renderLocations();
  if(state.read)host.querySelectorAll('select,input').forEach(el=>el.disabled=true);
}
function renderLocations(){
  const m=state.membership,host=q('#belonging');
  host.querySelector('.locations').replaceChildren();
  for(const w of activeWorlds()){
    const row=document.createElement('div'),p=m.placements[w.id];
    row.className='fields location';
    row.innerHTML=`<label>展示路径 · ${w.name}<input placeholder="自动推断"></label><label>排序<input type="number" placeholder="默认"></label>`;
    const [path,order]=row.querySelectorAll('input');
    path.value=p.hierarchyString??'';
    if(p.directoryId)path.placeholder='目录 · '+p.directoryId;
    order.value=p.order??'';
    path.oninput=()=>{delete p.directoryId;path.placeholder='自动推断';p.hierarchyString=path.value;membershipSummary()};
    order.oninput=()=>{p.order=order.value===''?undefined:order.valueAsNumber;membershipSummary()};
    host.querySelector('.locations').append(row);
  }
  if(state.read)host.querySelectorAll('select,input').forEach(el=>el.disabled=true);
}