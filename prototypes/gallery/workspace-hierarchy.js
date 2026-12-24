// Build semantic ownership independently from the optional author folders.
function workspaceHierarchy(space,db,resources){
  const records=space==='stories'?[...db.items.values()]:resources.rows().filter(n=>n.space===space);
  const byId=new Map(records.map(n=>[n.id,n])),owner=new Map(),hosts=new Set(['']);
  const own=(n,parent)=>{if(parent)owner.set(n.id,parent.id)};
  if(space==='stories'){
    for(const n of records){
      if(['分组','抽取池'].includes(n.type))hosts.add(n.id);
      for(const m of n.members)if(m.primary)owner.set(m.id,n.id);
    }
  }else{
    const find=(table,key)=>records.find(n=>n.table===table&&n.rawId===key);
    for(const n of records){
      const {table,raw}=n;
      if(['inits','areas','characters','characterVariants'].includes(table))hosts.add(n.id);
      if(table==='areas'||table==='areaMaps')own(n,find('inits',raw.initId));
      if(table==='spots')own(n,find('areas',raw.areaId));
      if(table==='characterVariants')own(n,find('characters',raw.proto));
      if(table==='charaProfiles')own(n,find('characters',raw.id));
      if(table==='favoriteItems'||table==='uniqueWeapons')own(n,find('characterVariants',raw.owner));
    }
  }
  const children=new Map([...hosts].map(id=>[id,[]]));
  for(const n of records)children.get(owner.get(n.id)||'').push(n.id);
  if(space==='stories')for(const n of records)if(hosts.has(n.id))
    children.set(n.id,n.members.filter(m=>m.primary).map(m=>m.id));
  return {records,byId,hosts,owner,children};
}

// Fixtures use stable identities. Order here never writes to the game-facing member lists.
const folderExamples={
  ias:[
    ['demo/inits/r','千禧篇',['demo/areaMaps/campus','demo/areas/school']],
    ['demo/inits/r','夏莱周边',['demo/areas/office','demo/areaMaps/officeWalk']],
    ['demo/areas/school','教学设施',['demo/spots/clubroom','demo/spots/warehouse']],
    ['demo/areas/school','生活设施',['demo/spots/canteen','demo/spots/roof']]
  ],
  stories:[['chapter','筹备阶段',['list','prepare']]],
  characters:[['','游戏开发部',['demo/characters/momoi']],['','通用培养资源',['demo/cultivateCurves/standard','demo/gears/bag','demo/traits/focus']]],
  economy:[['','试玩会',['demo/items/part','demo/items/cable','demo/dropTables/repair','demo/shops/supply']],['','招募',['demo/gachaPools/summer']]],
  rules:[['','试玩会筹备',['demo/milestones/ready','demo/milestoneListeners/check','demo/achievements/premiere','demo/funcletDefs/seats']],
    ['','舞台灯光',['demo/enhancements/bright','demo/triggerDefs/onArrival','demo/affectorPacks/light']]],
  presentation:[['','桃井',['demo/pics/portrait','demo/colorGroups/sea','demo/colorEquipments/summerBlue']],['','场景主题',['demo/themeDesigns/sunset']]],
  packs:[['','角色配置',['demo/characterPersistConfig/characterPersistConfig','demo/affectionConfig/affectionConfig']]]
};

function folderLayout(space,graph){
  const folders=new Map(),orders=new Map();
  let serial=0;
  const node=id=>folders.get(id)||graph.byId.get(id);
  const owner=id=>folders.get(id)?.owner??graph.owner.get(id)??'';
  const parent=id=>[...folders.values()].find(f=>f.children.includes(id))?.id??owner(id);
  const children=id=>folders.get(id)?.children??orders.get(id)??graph.children.get(id)??[];
  function chain(id){
    const path=[];
    while(id&&node(id)){path.unshift(node(id));id=parent(id)}
    return path;
  }
  function write(id,ids){
    if(folders.has(id))folders.get(id).children=ids;
    else orders.set(id,ids);
  }
  function create(at,name){
    if(!name.trim()||(!folders.has(at)&&!graph.hosts.has(at)))return;
    const id='folder/'+space+'/'+(++serial);
    const folder={id,space,type:'意群',folder:true,children:[],owner:folders.has(at)?owner(at):at,
      name:name.trim(),detail:'',phase:gallerySpaces[space].label,pack:'Gallery',links:[],members:[]};
    folders.set(id,folder);
    write(at,[...children(at),id]);
    return folder;
  }
  function canMove(id,to){
    return !!node(id)&&parent(id)!==to&&(to===owner(id)||folders.has(to)&&owner(to)===owner(id))&&
      !chain(to).some(n=>n.id===id);
  }
  function move(id,to){
    if(!canMove(id,to))return;
    const from=parent(id);
    write(from,children(from).filter(k=>k!==id));
    write(to,[...children(to),id]);
  }
  function shift(id,step){
    const at=parent(id),ids=[...children(at)],i=ids.indexOf(id);
    if(i<0||!ids[i+step])return;
    ids.splice(i+step,0,ids.splice(i,1)[0]);
    write(at,ids);
  }
  function dissolve(id){
    const at=parent(id),f=folders.get(id);
    if(!f)return;
    write(at,children(at).flatMap(k=>k===id?f.children:k));
    folders.delete(id);
    return at;
  }
  function sync(next){
    graph=next;
    // A deleted story container promotes its former children to the root.
    for(const f of folders.values())if(!graph.hosts.has(f.owner)){
      if(!folders.has(parent(f.id)))write('',[...children(''),f.id]);
      f.owner='';
    }
    for(const id of orders.keys())if(!graph.hosts.has(id))orders.delete(id);
    const valid=(id,host)=>node(id)&&owner(id)===host;
    for(const f of folders.values())f.children=f.children.filter(id=>valid(id,f.owner));
    for(const [host,order] of orders){
      const current=order.filter(id=>valid(id,host)&&parent(id)===host);
      for(const id of graph.children.get(host))if(!current.includes(id)&&parent(id)===host)current.push(id);
      write(host,current);
    }
  }
  for(const [host,label,ids] of folderExamples[space]||[]){
    if(!graph.hosts.has(host))continue;
    const before=children(host).findIndex(k=>ids.includes(k));
    const f=create(host,label);
    for(const id of ids)move(id,f.id);
    const order=children(host).filter(k=>k!==f.id);
    order.splice(Math.max(0,before),0,f.id);
    write(host,order);
  }
  function roots(refs){
    function item(id,path=[],alias=false){
      const n=node(id),ids=[...path,id],key=JSON.stringify(ids);
      refs.set(key,n);
      const nested=children(id).map(child=>item(child,ids));
      // Extra story placements remain references, outside the unique folder placement.
      for(const m of n.members)if(!m.primary)nested.push(item(m.id,ids,true));
      return {key,label:n.name,note:(alias?'收录 · ':'')+n.type,
        kind:n.type==='入口'?'entry':n.type==='演出'?'story':undefined,
        children:nested.length||n.folder?nested:undefined};
    }
    const list=children('').map(id=>item(id));
    return space==='packs'?[{key:'["@demo"]',label:'demo',note:'数据包',children:list}]:list;
  }
  return {space,folders,node,owner,parent,children,chain,create,canMove,move,shift,dissolve,sync,roots,
    hosts:()=>[...graph.hosts],records:()=>graph.records};
}
