// Projection only. Folder rows have no separate resource or document.
function workspaceRoots(space,rows,refs){
  const records=rows.filter(n=>n.space===space);
  function item(n,path=[]){
    const ids=[...path,n.id],key=JSON.stringify(ids);
    refs.set(key,n);
    const children=records.filter(c=>
      (n.table==='inits'&&c.table==='areas'&&c.raw.initId===n.rawId)||
      (n.table==='areas'&&c.table==='spots'&&c.raw.areaId===n.rawId)||
      (n.table==='characters'&&c.table==='characterVariants'&&c.raw.proto===n.rawId)
    ).map(child=>item(child,ids));
    return {key,label:n.name,note:n.type,children:children.length?children:undefined};
  }
  if(space==='ias')return records.filter(n=>['inits','areaMaps'].includes(n.table)).map(n=>item(n));
  if(space==='packs')return records.map(n=>item(n));
  return Object.entries(gallerySpaces[space].tables).flatMap(([table,label])=>{
    if(table==='characterVariants')return [];
    const group=records.filter(n=>n.table===table);
    if(table==='characters')return group.map(n=>item(n));
    if(!group.length)return [];
    const key='@'+table;
    return [{key:JSON.stringify([key]),label,note:String(group.length),children:group.map(n=>item(n,[key]))}];
  });
}

function showWorkspaceRecord(n,ui){
  const {body,info,pathBar,inspectorTitle,button,escape,refs}=ui;
  inspectorTitle.textContent='引用与来源';
  pathBar.innerHTML=escape(n.phase)+' › '+escape(n.type)+' › <b>'+escape(n.name)+'</b>';
  const facts=[];
  const titles={exp:'经验',roster:'角色名册',chatRead:'聊天已读',maxLevel:'等级上限',expBeyond:'额外经验',
    'festival/seats':'试玩名额',amount:'数量',min:'最少',max:'最多',weight:'权重',maxStacks:'叠加上限',
    activeAvatar:'当前头像',kind:'类型',type:'类型',name:'名称',fromNodeId:'起点',toNodeId:'终点'};
  function collect(value,path=''){
    if(value&&typeof value==='object'){
      for(const [k,v] of Object.entries(value))collect(v,path?path+'.'+k:k);
      return;
    }
    const label=titles[path.split('.').at(-1)];
    if(label)facts.push('<div class="pair" title="'+escape(path)+'"><span>'+label+'</span><b>'+escape(value)+'</b></div>');
  }
  for(const [k,v] of Object.entries(n.raw))if(k!=='name')collect(v,k);
  body.innerHTML=`<div class="banner labTitle"><span><strong>${escape(n.name)}</strong><code>${n.table} · ${escape(n.rawId)}</code></span><b>${n.type}</b></div>
    <div class="fields"><label class="wide">展示名<input id="labName" maxlength="60" value="${escape(n.name)}"></label>
    <label class="wide">说明<textarea id="labDetail" rows="2" placeholder="添加样例说明">${escape(n.detail)}</textarea></label></div>
    ${heading('样例字段')}<div class="pair"><span>数据包</span><code>${n.pack}</code></div>
    <div class="pair"><span>资源表</span><code>${n.table}</code></div>${facts.join('')}
    <div class="labLine">${button('index','内容索引',n.id)}</div>`;
  const relations={proto:'角色原型',curve:'培养曲线',id:'所属角色',colorGroupId:'配色组',members:'招募成员',featured:'精选变体',
    initId:'所属世界线',areaId:'关联区域',defaultAreas:'初始区域',defaultSpots:'初始地点',adjacentAreaIds:'相邻区域',
    navigationMapId:'导航图',gachaPools:'招募池',tags:'标签',shopId:'商店',owner:'持有变体',initialTraits:'初始特质',
    uniqueWeapon:'专属武器',favoriteItem:'爱用品',pic:'头像',itemId:'物品',listenerId:'监听',milestoneId:'里程碑',
    characterId:'角色',availableInits:'适用世界'};
  function group(title,edges){
    return heading(title+' · '+edges.length)+(edges.map(({item,label,missing})=>
      '<div class="resourceEdge"><small>'+escape(relations[label.split('.').at(-1)]||'关联')+' · '+escape(label)+'</small>'+
      (item?button('open',item.name,item.id)+'<small>'+item.type+'</small>':'<span>'+escape(missing)+'</span>')+'</div>'
    ).join('')||'<small>暂无'+title+'</small>');
  }
  info.innerHTML=group('引用',refs.outgoing)+group('被引用',refs.incoming);
}
