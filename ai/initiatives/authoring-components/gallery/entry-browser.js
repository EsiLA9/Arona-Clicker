// A placement belongs to a view. Preview identity includes the source package.
const browseHost=document.querySelector('#browseTree'), browseScroll=document.querySelector('#outline');
const viewMenu=document.querySelector('#browseView'), typeMenu=document.querySelector('#browseType'), depthMenu=document.querySelector('#browseDepth'), queryBox=document.querySelector('#browseQuery');
const viewStates=new Map();
const enterLevel=document.createElement('button');
enterLevel.popover='auto';
enterLevel.textContent='进入该层级工作';
enterLevel.style.cssText='position:fixed;inset:auto;margin:0;box-shadow:0 3px 12px #20395326';
document.body.append(enterLevel);
let restoring=false;

let view=viewMenu.selectedIndex,signature='',previewKey='base/'+entryId;
function viewState(){
  if(!viewStates.has(view))viewStates.set(view,{path:[],type:0,depth:0,term:'',folds:new Map(),top:0});
  return viewStates.get(view);
}
function browserRows(){

  const m=state.membership;
  const rows=rehearsal.map(r=>({...r,relation:state.row?.edges.find(([,id])=>id===r.id)?.[0]||''}));
  rows.push({name:'白子 · 出发前的饮料',id:entryId,pack:'base',type:'Entry',kind:'entry',
    category:'主动入口',worlds:['阿拜多斯篇'],groups:groups.filter(([,ids])=>ids.includes(entryId)).map(g=>g[0]),detail:'出发前的饮料'});
  const current=rows.find(r=>r.id===(state.row?.id??entryId));
  Object.assign(current,{category:state.values.kind===channels[0]?'主动入口':'被动入口',
    worlds:activeWorlds().map(w=>w.name),groups:m.groups,relation:'当前编辑'});
  for(const row of rows){
    if(row.type==='Story'){
      const index=stories.findIndex(st=>st[1]===row.id);
      row.relation=index===state.story?'直接起始':stories[state.story]?.[4].includes(index)?'可能转移':'';
    }
    if(row.type==='抽取池'){
      row.detail+=' '+row.edges.map(([label,id])=>rehearsalEntries.find(e=>e.id===id).name+'（'+label+'）').join('、');
      if(state.values.kind===channels[1]&&state.pool?.id===row.id)row.relation='所在抽取池';
    }
  }
  for(const [i,[name,id,pack,detail]] of stories.entries()){
    if(rehearsal.some(r=>r.id===id))continue;
    const init=filing[id];
    rows.push({name,id,pack,type:'Story',kind:'story',category:init||'未归档',worlds:init?[init]:[],
      groups:groups.filter(([,ids])=>ids.includes(id)).map(g=>g[0]),detail,
      relation:i===state.story?'直接起始':stories[state.story]?.[4].includes(i)?'可能转移':''});
  }
  for(const [id,name,category,init,group] of [
    ['return','白子 · 回程','主动入口','阿拜多斯篇','补给路线'],
    ['noon','星野 · 午休','被动入口','阿拜多斯篇',''],
    ['night','夜间巡逻','被动入口','夏日支线','夜间巡逻']
  ])rows.push({id:'entry.'+id,name,type:'Entry',kind:'entry',pack:'base',category,worlds:[init],groups:group?[group]:[],detail:category,
    relation:name===state.values.nextEntry?'独立后续':name===state.values.child?'羁绊邀请':''});
  for(const w of activeWorlds()){
    const path=m.placements[w.id].hierarchyString||'自动推断';
    rows.push({name:path,id:'directory.'+w.id,pack:'base',type:'剧情组织',category:'故事目录',worlds:[w.name],groups:[],detail:w.name+' · '+path,relation:'目录位置'});
  }
  rows.push({name:'阿拜多斯 · 日常事件',id:'pool.daily',pack:'base',type:'剧情组织',category:'被动池',worlds:['阿拜多斯篇'],groups:[],detail:'随机入口的抽取池',relation:!state.row&&state.values.kind===channels[1]?'所在抽取池':''});
  for(const [name] of groups)rows.push({name,id:'group.'+name,pack:'作者工作区',type:'剧情组织',category:'意群',worlds:[],groups:[name],detail:'作者编排的跨类型成员集合',relation:m.groups.includes(name)?'所属意群':''});
  return rows.map(r=>({...r,key:r.pack+'/'+r.id}));
}
function pathsFor(r){
  switch(view){
    case 0:return [[r.type,r.category]];
    case 1:return (r.worlds.length?r.worlds:['未指定世界线']).map(w=>[w]);
    case 2:return (r.groups.length?r.groups:['未加入意群']).map(g=>[g]);
    case 3:return [[r.pack==='base'?'当前包 · base':r.pack==='作者工作区'?r.pack:'其他包 · '+r.pack]];
    case 5:{
      if(r.path)return [r.path];
      const root=r.pack==='base'?'阿拜多斯':r.pack;
      return [r.type==='剧情组织'&&r.category!=='被动池'?[root,r.category]:[root]];
    }
    case 6:return r.path?r.groups.map(g=>["2.3R",g]):[["未指定阶段"]];
    case 4:
      return r.relation?[[r.relation]]:[];
  }
}
// Match placements independently of the selected object and the expansion state.
let markBrowserHits;
function refreshBrowser(force=false){
  const rows=browserRows(),stamp=JSON.stringify(rows);
  if(!force&&signature===stamp)return;
  signature=stamp;
  enterLevel.hidePopover();
  const s=viewState(),root=new Map(),records=new Map(),paths=new Map();
  const positions=rows.flatMap(row=>pathsFor(row).map(path=>({row,path})));
  const prefix=path=>s.path.every((part,i)=>part===path[i]);
  while(s.path.length&&!positions.some(p=>prefix(p.path)))s.path.pop();
  const searchIndex=new Map();
  for(const {row,path} of positions){
    if(!prefix(path))continue;
    const parents=[];
    let parent=root;
    for(let i=s.path.length;i<path.length;i++){
      const label=path[i],parts=path.slice(0,i+1),key=JSON.stringify(parts);
      if(!parent.has(key))parent.set(key,{label,key,sub:new Map(),count:0});
      const folder=parent.get(key);
      parents.push(key);
      paths.set(key,parts);folder.count++;parent=folder.sub;
    }
    const key=JSON.stringify([...path,row.key]);
    records.set(key,row);
    searchIndex.set(key,{parents,text:[row.name,row.id,row.pack,...path].join(' ').toLowerCase()});
    parent.set(key,{key,label:row.name,kind:row.kind,note:row.id===(state.row?.id??entryId)?'当前':row.path&&row.type==='Entry'?row.category:row.kind?undefined:row.category});
  }
  function children(map){
    return Array.from(map.values(),n=>n.sub?{key:n.key,label:n.label,note:String(n.count),children:children(n.sub)}:n);
  }
  const crumbs=document.querySelector('#crumbs');
  crumbs.replaceChildren();
  ['全部',...s.path].forEach((label,i)=>{
    const b=document.createElement('button');b.textContent=label;b.title=label;
    b.disabled=i===s.path.length;
    b.onclick=()=>{s.path=s.path.slice(0,i);s.top=0;refreshBrowser(true)};
    crumbs.append(b);
  });
  function preview(row){
    const host=document.querySelector('#browsePreview');host.replaceChildren();
    if(!row){host.textContent='当前范围没有选中的对象';return}
    for(const [tag,text] of [['small',row.type+' · '+row.pack+(row.id===(state.row?.id??entryId)?' · 正在编辑':' · 预览')],['div',row.name],['code',row.id],['p',row.detail]]){
      const el=document.createElement(tag);el.textContent=text;host.append(el);
    }
  }
  const initial=[...records].find(([,r])=>r.key===previewKey);
  preview(initial?.[1]);
  function enter(key){
    s.path=paths.get(key);s.top=0;refreshBrowser(true);
  }
  browseHost.oncontextmenu=event=>{
    enterLevel.hidePopover();
    const key=event.target.closest('li[data-editor-placement-key]')?.dataset.editorPlacementKey;
    if(!paths.has(key))return;
    event.preventDefault();
    enterLevel.onclick=()=>enter(key);
    enterLevel.showPopover();
    enterLevel.style.left=Math.max(0,Math.min(event.clientX,innerWidth-enterLevel.offsetWidth))+'px';
    enterLevel.style.top=Math.max(0,Math.min(event.clientY,innerHeight-enterLevel.offsetHeight))+'px';
  };
  EntryDirectory.mountStaticDirectory(browseHost,children(root),key=>{
    const row=records.get(key);previewKey=row.key;preview(row);if(row.type==='Entry')selectEntry(row.id);
  },initial?.[0]);
  const folders=new Map();
  for(const item of browseHost.querySelectorAll('li[data-editor-placement-key]')){
    const key=item.dataset.editorPlacementKey;
    const row=records.get(key);
    if(row){
      searchIndex.get(key).item=item;
      // Demo affordance only. Preview-only rows use the ordinary directory style.
      item.toggleAttribute('data-demo-instance',row.type==='Entry'&&canOpenEntry(row.id));
    }else{
      const note=item.querySelector(':scope > .editor-directory-heading .editor-directory-note');
      folders.set(key,{note,total:note.textContent});
    }
  }
  markBrowserHits=()=>{
    const term=s.term.trim().toLowerCase();
    const filtering=Boolean(term||s.type);
    const counts=new Map();
    let hits=0;
    for(const [key,{item,text,parents}] of searchIndex){
      const hit=filtering&&(!s.type||records.get(key).type===typeMenu.value)&&text.includes(term);
      item.toggleAttribute('data-editor-search-hit',hit);
      if(!hit)continue;
      hits++;
      for(const parent of parents)counts.set(parent,(counts.get(parent)||0)+1);
    }
    for(const [key,{note,total}] of folders){
      const count=counts.get(key);
      note.classList.toggle('has-hits',!!count);
      note.textContent=count?count+' / '+total:total;
    }
    document.querySelector('#browseHits').textContent=filtering?'命中 '+hits+' 项':'';
  };
  markBrowserHits();
  restoring=true;
  for(const toggle of browseHost.querySelectorAll('[data-editor-expand]')){
    const key=toggle.dataset.editorPlacementKey;
    const closed=s.folds.get(key)??(s.depth>0&&paths.get(key).length-s.path.length>=s.depth);
    if(closed)toggle.click();
  }
  restoring=false;
  browseScroll.scrollTop=s.top;

}
browseHost.addEventListener('click',event=>{
  const label=event.target.closest('[data-editor-placement-select]');
  const arrow=label?.parentElement.querySelector('[data-editor-expand]');
  if(arrow){
    event.preventDefault();
    event.stopImmediatePropagation();
    arrow.click();
    return;
  }
  const toggle=event.target.closest('[data-editor-expand]');
  if(toggle&&!restoring)
    viewState().folds.set(toggle.dataset.editorPlacementKey,toggle.getAttribute('aria-expanded')==='true');
},true);
browseScroll.onscroll=()=>viewState().top=browseScroll.scrollTop;
viewMenu.onchange=()=>{
  viewState().top=browseScroll.scrollTop;
  view=viewMenu.selectedIndex;
  const s=viewState();
  typeMenu.selectedIndex=s.type;depthMenu.selectedIndex=s.depth;queryBox.value=s.term;
  refreshBrowser(true);
};
typeMenu.onchange=queryBox.oninput=()=>{
  const s=viewState();
  s.type=typeMenu.selectedIndex;
  s.term=queryBox.value;
  markBrowserHits();
};
depthMenu.onchange=()=>{
  const s=viewState();
  s.folds.clear();
  s.depth=depthMenu.selectedIndex;
  s.top=0;
  refreshBrowser(true);
};
attachScroll(browseScroll);
