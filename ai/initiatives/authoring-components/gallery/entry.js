const q = selector => document.querySelector(selector);
const stories = [
  ['白子 · 清晨的集合','shiroko.morning','base','带上饮料了吗？',[1,2],'has_drink'],
  ['白子 · 去往沙漠','shiroko.desert','base','我们出发吧。',[],'departed'],
  ['补给商店 · 临时采购','shop.supply','base','还需要再买点什么吗？',[1],'supply_ready'],
  ['白子 · 旧校舍','shiroko.school','base','绕道学校吧。',[],'school_open'],
  ['旧校舍 · 扩展包','shiroko.school','extra','今天从后门走。',[],'gate_open'],
  ['白子 · 海边的集合','shiroko.beach','summer','海风好大。',[],'beach_ready'],
  ['白子 · 整理行装','shiroko.pack','base','再检查一次背包。',[],'packed'],
  ['白子 · 夜间巡逻','shiroko.patrol','base','天黑了。',[],'patrol']
];
for(const r of rehearsal.filter(r=>r.type==='Story')){
  filing[r.id]=r.worlds[0];
  stories.push([r.name,r.id,r.pack,r.detail,[],r.id+'.seen']);
}
for(const r of rehearsal){
  for(const name of r.groups){
    let group=groups.find(g=>g[0]===name);
    if(!group)groups.push(group=[name,[]]);
    group[1].push(r.id);
  }
  if(r.type==='Story')stories.find(s=>s[1]===r.id)[4]=r.edges.map(([,id])=>stories.findIndex(s=>s[1]===id));
}
const book = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15"/></svg>';
let state;
function create(key) {
  return {membership:initialMembership(),values:{},page:'basic',scroll:{},right:0,read:key===1, story:key===2?-1:0, title:'',
    roots:sampleConditions()};
}
function createRehearsal(row,readOnly){
  const s=create(readOnly?1:0),pool=poolFor(row.id);
  s.row=row;s.pool=pool;
  s.story=stories.findIndex(st=>st[1]===row.edges[0][1]);
  Object.assign(s.membership,{profile:pool?2:3,owner:'',availableInits:row.worlds.map(n=>worlds.find(w=>w.name===n).id),
    groups:[...row.groups],tags:[['school','millennium'],['story',pool?'daily':'main']]});
  for(const id of s.membership.availableInits)s.membership.placements[id]={hierarchyString:row.path.join('/')};
  const weight=pool?.edges.find(([,id])=>id===row.id)[0].match(/\d+/);
  s.values={kind:channels[pool?1:0],desc:row.detail,weight:weight?.[0]??'1',part:'千禧',chapter:row.path[1],
    category:pool?'偶发故事':'主线故事',nextEntry:row.id==='plan'?'零预算筹备':'未指定',guard:stories[s.story][0],required:stories[s.story][0],denial:'尚未满足准备条件。'};
  const flag=(key,value=1)=>({target:'flag',key,value,comparator:'=='});
  s.roots.trigger.conditions=pool?[flag('prepared'),flag(pool.id==='equipment'?'projector':'players',0)]:
    row.id==='show'?[flag('projector'),flag('players')]:row.id==='prepare'?[{target:'hasReadStoryInRun',key:'meeting',value:1,comparator:'=='}]:[{target:'alwaysTrue',value:1,comparator:'=='}];
  return s;
}
let sceneDrafts;
function selectEntry(id){
  const row=rehearsalEntries.find(r=>r.id===id);
  if(!row&&id!==entryId)return;
  if(!sceneDrafts.has(id))sceneDrafts.set(id,createRehearsal(row,state.read));
  draw(sceneDrafts.get(id));
}
function draw(s) {
  if(state){state.scroll[state.page]=pageScroll.scrollTop;state.right=inspector.scrollTop}
  state=s;
  q('.identity strong').textContent=s.row?.name??'白子 · 出发前的饮料';
  q('.identity code').textContent=s.row?.id??entryId;
  q('#entrySource').textContent=(s.row?.pack??'base')+' / entries.json';
  hideQuick();
  q('#mode').textContent=s.read?'只读版本':'当前编辑';
  q('#pick').textContent=s.read?'高级查阅…':'高级选择…';
  q('#edit').textContent=s.read?'查看条件':'编辑条件';
  q('#title').readOnly=s.read;
  q('#title').value=s.title;
  q('#clear').disabled=s.read || !s.title;
  const story=stories[s.story];
  q('#title').placeholder=story?.[0] || '未找到剧情';
  const [name,id]=story ?? ['关联剧情缺失','shiroko.old_departure'];
  q('#target').innerHTML=`<div class="banner${story?'':' missing'}">${book}<span><strong>${name}</strong><code>${id}</code></span>${story?'起始于此':'未找到目标'}</div>`;
  storyInput.value=id;
  storyInput.readOnly=s.read;
  const calls=story?[s.story,...story[4]]:[];
  q('#calls').innerHTML=calls.map((i,k)=>`<div class="call"><small>${k?'可能转移':'直接起始'}</small>${stories[i][0]}<code>${stories[i][1]}</code></div>`).join('') || '<p>起始剧情缺失</p>';
  q('#flags').innerHTML=calls.map(i=>`<p><span class="tag">写入</span><code>${stories[i][5]}</code><small>${stories[i][0]}</small></p>`).join('') || '<p>暂无可用标记</p>';
  tree(q('#summary'),s.roots.trigger);
  details();
  displayPage();
  inspector.scrollTop=s.right;
}
q('#title').oninput=e=>{
  state.title=e.target.value;
  q('#clear').disabled=!state.title;
};
q('#clear').onclick=()=>{state.title='';draw(state);q('#title').focus()};
const quick=q('#quick'), search=q('#search'), storyInput=q('#storyInput');
setupStoryPicker();

function tree(host,root,selected,select){
  host.replaceChildren();
  function append(container,node,parent){
    const row=document.createElement(select?'button':'div');
    row.className='node';
    if(node.conditions){
      row.innerHTML=`<small class="${node.type==='AND'?'logic':'any'}">${node.type==='AND'?'全部':'任一'}</small>${node.type==='AND'?'同时满足':'至少满足一项'} · ${node.conditions.length}`;
    }else{
      const [type,name,value]=describeLeaf(node);
      row.innerHTML=`<small>${type}</small>${name}　${value}`;
    }
    if(select){
      row.setAttribute('aria-pressed',String(node===selected));
      row.onclick=()=>select(node,parent);
    }
    container.append(row);
    if(node.conditions){
      const branch=document.createElement('div');
      branch.className='branch';
      container.append(branch);
      node.conditions.forEach(child=>append(branch,child,node));
    }
  }
  append(host,root);
}
const editor=q('#editor');
q('#edit').onclick=()=>openConditions('trigger','触发条件');
function openConditions(slot,title){
  const root=structuredClone(state.roots[slot]);
  editor.innerHTML='<header>'+title+'<button aria-label="关闭">×</button></header><div class="split"><div class="tree"></div><div class="props"></div></div><div class="actions"><span class="error" role="alert"></span><button id="back">取消</button><button class="primary" id="apply">确认条件</button></div>';
  q('#back').onclick=q('#editor header button').onclick=()=>editor.close();
  q('#apply').hidden=state.read;
  q('#back').textContent=state.read?'关闭':'取消';
  function show(node,parent){
    q('#editor .error').textContent='';
    tree(q('.tree'),root,node,show);
    q('.tree [aria-pressed=true]').scrollIntoView({block:'nearest'});
    const props=q('.props');
    if(node.conditions){
      props.innerHTML='<label>组内关系<select><option>全部满足</option><option>任一满足</option></select></label><button id="add">＋ 条件</button><button id="group">＋ 分组</button>';
      const select=props.querySelector('select');
      select.selectedIndex=Number(node.type==='OR');
      select.onchange=()=>{node.type=select.selectedIndex?'OR':'AND';show(node,parent)};
      q('#add').onclick=()=>{node.conditions.push({});show(node,parent)};
      q('#group').onclick=()=>{node.conditions.push({type:'AND',conditions:[]});show(node,parent)};
    }else renderLeaf(props,node,slot,()=>show(node,parent),()=>tree(q('.tree'),root,node,show));
    if(parent){
      const remove=document.createElement('button');
      remove.className='danger';
      remove.textContent=node.conditions?'移除分组':'移除条件';
      remove.onclick=()=>{parent.conditions.splice(parent.conditions.indexOf(node),1);show(root)};
      props.append(remove);
    }
    if(state.read) props.querySelectorAll('button:not(.browse),select,input').forEach(el=>el.disabled=true);
  }
  function valid(node,parent){
    if(node.conditions?.length) return node.conditions.every(child=>valid(child,node));
    if(node.target && (node.key || node.target==="alwaysTrue") && Number.isFinite(node.value)) return true;
    show(node,parent);
    q('#editor .error').textContent=node.conditions?'请添加条件或移除空组。':'请选择目标、引用并填写有效数值。';
    return false;
  }
  q('#apply').onclick=()=>{
    if(!state.read && valid(root)){state.roots[slot]=root;editor.close();if(slot==='trigger') tree(q('#summary'),root);else refreshConditionButtons()}
  };
  editor.showModal();
  show(root);
};
mountSample(key=>new Map([[entryId,create(key)]]),drafts=>{
  sceneDrafts=drafts;previewKey='base/'+entryId;draw(drafts.get(entryId));
});
q('#width').onchange=e=>{
  const style=document.documentElement.style;
  if(e.target.selectedIndex) style.setProperty('--inspector',e.target.value+'px');
  else style.removeProperty('--inspector');
};
