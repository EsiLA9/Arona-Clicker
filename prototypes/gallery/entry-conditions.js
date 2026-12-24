// Target keys and comparisons follow src/engine/types/expression.ts.
// The IDs and sources below belong only to this demo.
const refs={
  resource:[['信用点','credit'],['青辉石','pyroxene']],
  spot:[['补给站','supply_station'],['活动室','club_room']],
  variant:[['砂狼白子 · 常服','shiroko.default'],['砂狼白子 · 骑行','shiroko.cycling'],['小鸟游星野 · 常服','hoshino.default']],
  area:[['阿拜多斯高中','abydos'],['补给商店','supply_shop'],['沙漠公路','desert_road']],
  enhancement:[['背包扩容','bag_up'],['快速补给','quick_supply']],
  flag:[['取得投影仪','projector'],['试玩员到齐','players'],['筹备已开放','prepared'],['备好补给','supply_ready'],['已经出发','departed'],['携带饮料','has_drink']]
};
const targets={
  resource:['资源数量','resource'],spotLevel:['设施等级','spot'],affectionLevel:['好感等级','variant'],
  area:['当前区域','area',['不在','位于']],flag:['存档标记','flag',['不存在','存在']],
  hasEnh:['强化','enhancement',['未拥有','已拥有']],
  hasReadStory:['全局剧情','stories',['未完成','已完成']],
  hasReadStoryInRun:['本轮剧情','stories',['未完成','已完成']],
  visitedStoryInChain:['本次剧情链','stories',['未经过','已经过']],
  tagCount:['分类收集数量'],alwaysTrue:['固定值 1']
};
const comparisons={'==':'等于','!=':'不等于','>=':'至少','<=':'至多','>':'大于','<':'小于'};
const tagExamples={characters:['角色','school/abydos','school/millennium'],spots:['设施','office','supply'],areas:['区域','campus','desert']};
function candidates(kind){
  if(kind==='stories')return stories;
  return (refs[kind]||[]).map(([name,id])=>[name,id,'base',name]);
}
function sampleConditions(){
  const leaf=(target,key,value=1,comparator='==')=>({target,key,comparator,value});
  const group=(...conditions)=>({type:'AND',conditions});
  return {
    trigger:group(leaf('area','supply_shop'),leaf('resource','credit',500,'>='),{type:'OR',conditions:[
      leaf('affectionLevel','shiroko.default',5,'>='),leaf('hasReadStoryInRun','shiroko.desert')]}),
    rewardIf:group(leaf('visitedStoryInChain','shop.supply')),
    reactionIf:group(leaf('flag','supply_ready')),
    unblock:group(leaf('hasEnh','bag_up')),
    revealIf:group(leaf('tagCount','characters:school/abydos',2,'>='))
  };
}
function describeLeaf(node){
  if(!node.target)return ['条件','待填写',''];
  const [label,kind,states]=targets[node.target];
  let name=candidates(kind).find(r=>r[1]===node.key)?.[0] || node.key || (kind?'待选择':'');
  if(node.target==='tagCount'){
    const [category,path]=node.key.split(':');
    name=tagExamples[category][0]+' / '+path;
  }
  const result=states?states[node.value]:comparisons[node.comparator]+' '+(node.value??'待填写');
  return [label,name,result];
}
function conditionButton(slot,label){
  return '<div><span>'+label+'</span><button class="condition-link" data-slot="'+slot+'" data-label="'+label+'"></button></div>';
}
function refreshConditionButtons(){
  for(const btn of document.querySelectorAll('[data-slot]')){
    const {slot,label}=btn.dataset;
    const root=state.roots[slot];
    btn.textContent=root.conditions.length===1 && root.conditions[0].target?
      describeLeaf(root.conditions[0]).join(' · '):(root.type==='AND'?'全部':'任一')+' · '+root.conditions.length+' 项';
    btn.onclick=()=>openConditions(slot,label);
  }
}
function renderLeaf(props,node,slot,redraw,preview){
  props.replaceChildren();
  function select(label,entries,value,change){
    const wrap=document.createElement('label'), menu=document.createElement('select');
    wrap.textContent=label;
    for(const [id,name] of entries)menu.add(new Option(name,id));
    menu.value=value;
    menu.onchange=()=>{change(menu.value);redraw()};
    wrap.append(menu);
    props.append(wrap);
    return menu;
  }
  const available=Object.entries(targets).filter(([key])=>slot==='rewardIf'||key!=='visitedStoryInChain');
  if(!node.target)available.unshift(['',['选择条件类型']]);
  const menu=select('判断内容',available.map(([id,[label]])=>[id,label]),node.target||'',target=>{
    const [,kind,states]=targets[target];
    const keep=kind && targets[node.target]?.[1]===kind;
    Object.assign(node,{target,key:keep?node.key:target==='tagCount'?'characters:school/abydos':'',
      comparator:states||target==='alwaysTrue'?'==':'>=',value:1});
  });
  if(!node.target){menu.options[0].disabled=true;return}
  const [label,kind,states]=targets[node.target];
  if(kind){
    const rows=candidates(kind);
    const pick=document.createElement('button');
    pick.className='browse';
    const selected=rows.find(row=>row[1]===node.key);
    pick.textContent=selected?.[0]||'选择对象…';
    const id=document.createElement('code');
    id.textContent=node.key;
    pick.append(id);
    pick.onclick=()=>picker('',{rows,label,current:node.key,folder:kind,
      chooseRow:row=>{node.key=row[1];redraw();q('.browse').focus()}});
    props.append(pick);
  }
  if(node.target==='tagCount'){
    const [category,path]=node.key.split(':');
    select('收集类别',Object.entries(tagExamples).map(([id,v])=>[id,v[0]]),category,v=>node.key=v+':'+tagExamples[v][1]);
    select('标签路径',tagExamples[category].slice(1).map(v=>[v,v]),path,v=>node.key=category+':'+v);
  }
  if(states){
    select('判断结果',states.map((v,i)=>[String(i),v]),String(node.value),v=>node.value=Number(v));
  }else{
    select('比较方式',Object.entries(comparisons),node.comparator,v=>node.comparator=v);
    const input=document.createElement('input');
    input.type='number';input.step='any';input.value=node.value??'';
    input.setAttribute('aria-label','比较数值');
    input.oninput=()=>{
      node.value=Number.isFinite(input.valueAsNumber)?input.valueAsNumber:null;
      q('#editor .error').textContent='';
      preview();
    };
    props.append(input);
  }
  if(node.target==='flag')props.insertAdjacentHTML('beforeend','<p>只检查标记是否存在，不读取它的值。</p>');
}
