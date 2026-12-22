// One resource per pack/table/key. Story rows keep their existing session keys.
const gallerySpaces={
  packs:{label:'数据包',path:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
    tables:{gearConfig:'装备配置',characterPersistConfig:'角色持久化',affectionConfig:'好感配置',extras:'扩展值'}},
  stories:{label:'故事',path:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15'},
  ias:{label:'IAS',path:'M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15M15 6v15',
    tables:{inits:'世界线',areas:'区域',spots:'地点',areaMaps:'区域导航图'}},
  characters:{label:'角色',path:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0Z',
    tables:{characters:'角色原型',characterVariants:'变体',charaProfiles:'演出档案',cultivateCurves:'培养曲线',gears:'装备',favoriteItems:'爱用品',uniqueWeapons:'专属武器',traits:'特质'}},
  economy:{label:'物资',path:'M3 8h18l-1 13H4zM8 10V6a4 4 0 0 1 8 0v4M9 15h6',
    tables:{items:'物品',dropTables:'掉落表',shops:'商店',gachaPools:'招募池'}},
  rules:{label:'规则',path:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4h4v4H7zM13 10h4v4h-4zM7 16h4v4H7z',
    tables:{enhancements:'强化',triggerDefs:'触发器',affectorPacks:'效果包',funcletDefs:'函数',milestones:'里程碑',milestoneListeners:'监听',achievements:'成就'}},
  presentation:{label:'表现',path:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
    tables:{pics:'图片',resourceDefinitions:'资源定义',tags:'标签',colorGroups:'配色组',colorEquipments:'配色装备',themeDesigns:'主题'}}
};

function galleryResources(){
  const data=structuredClone(EntryDirectory.fixtures),shared=new Map(),creatable=new Map();
  const names={charaProfiles:'桃井 · 演出档案',cultivateCurves:'标准培养',favoriteItems:'随身手柄',uniqueWeapons:'桃井的专武',
    dropTables:'维修材料',gachaPools:'夏日招募',triggerDefs:'到达会场',affectorPacks:'灯光效果',funcletDefs:'剩余席位',
    milestones:'准备就绪',milestoneListeners:'筹备检查',pics:'桃井 · 微笑'};
  const key=(table,id)=>'demo/'+table+'/'+id;
  const sharedLayouts=new Map();
  let serial=1;
  function record(space,table,type,raw,localName){
    const rawId=raw.resourceId??raw.id??table;
    const name=localName||raw.name||raw.title||raw.label||names[table]||type;
    const n={space,table,type,raw,rawId,id:key(table,rawId),pack:'demo',name,phase:gallerySpaces[space].label,
      detail:raw.description||'',links:[],members:[]};
    shared.set(n.id,n);
    return n;
  }
  for(const [space,{tables}] of Object.entries(gallerySpaces)){
    for(const [table,type] of Object.entries(tables||{})){
      const rows=data[table];
      for(const row of Array.isArray(rows)?rows:[rows])record(space,table,type,row);
      if(['items','gears','traits','enhancements','tags','resourceDefinitions'].includes(table))
        creatable.set(type,{space,table});
    }
  }
  // Fields only. A matching string in text, tags or local IDs is never a reference.
  const routes={
    gearConfig:{'expItems.itemId':'items'},
    inits:{defaultAreas:'areas',navigationMapId:'areaMaps'},
    areas:{initId:'inits',defaultSpots:'spots',adjacentAreaIds:'areas'},
    spots:{areaId:'areas',gachaPools:'gachaPools','functionalities.shopId':'shops',tags:'tags'},
    areaMaps:{initId:'inits','nodes.action.areaId':'areas','nodes.action.mapId':'areaMaps'},
    characterVariants:{proto:'characters',curve:'cultivateCurves',colorGroupId:'colorGroups',
      'progression.favoriteItem':'favoriteItems','progression.uniqueWeapon':'uniqueWeapons','progression.initialTraits':'traits'},
    charaProfiles:{id:'characters','avatars.pic':'pics'},
    favoriteItems:{owner:'characterVariants'},uniqueWeapons:{owner:'characterVariants'},
    shops:{'entries.offer.itemId':'items'},dropTables:{'entries.itemId':'items'},
    gachaPools:{members:'characterVariants',featured:'characterVariants'},
    milestoneListeners:{areaId:'areas',milestoneId:'milestones'},achievements:{listenerId:'milestoneListeners'},
    colorEquipments:{colorGroupId:'colorGroups'},
    stories:{initId:'inits','startContext.areaId':'areas','startContext.characterId':'characterVariants','nodes.content.characterId':'characters'},
    storyDirectories:{initId:'inits'}
  };
  function attach(db,alternate){
    const world=alternate?'if':'r';
    const visible=n=>{
      const {raw,table}=n;
      if(table==='inits')return raw.id===world;
      if(table==='areas'||table==='areaMaps')return raw.initId===world;
      if(table==='spots')return data.areas.find(a=>a.id===raw.areaId)?.initId===world;
      return true;
    };
    // Legacy story links keep their stable sample paths even after a display rename.
    const placeOf=n=>data.areas.find(a=>a.id===n.raw.areaId).name+' / '+n.raw.name;
    const rows=()=>[...shared.values()].filter(visible);
    const spots=new Map(rows().filter(n=>n.table==='spots').map(n=>[placeOf(n),n]));
    function placeLabel(path){
      const spot=spots.get(path);
      return spot?shared.get(key('areas',spot.raw.areaId)).name+' / '+spot.name:path;
    }
    const layouts=new Map();
    const folder=id=>layouts.get(id?.split('/')[1])?.folders.get(id);
    const node=id=>{
      if(id?.startsWith('folder/'))return folder(id);
      const n=shared.get(id);
      return n?(visible(n)?n:undefined):db.items.get(id);
    };
    // Store extra fields on the existing story objects. Membership and start links stay live.
    const storyFields=[];
    if(!alternate)for(const table of ['stories','storyDirectories','activeStories','passiveStories','passivePools']){
      for(const raw of data[table]){
        const n=db.items.get(raw.id);
        if(!n)continue;
        if(n.form){
          n.start=raw.storyId;
          n.form.membership.availableInits=[...raw.availableInits];
          for(const {initId,directoryId,hierarchyString} of raw.directoryPlacements||[])
            n.form.membership.placements[initId]=directoryId?{directoryId}:{hierarchyString};
          const activation=raw.activation;
          n.form.values.kind=channels[['active','random','affection'].indexOf(activation.kind)];
          if(activation.kind==='random'){
            n.form.values.weight=String(activation.weight);
            n.form.values.repeat=activation.repeatable?'是':'否';
          }
        }
        if(table==='passivePools'){
          // Match the fixture order while preserving primary ownership and extra placements.
          const members=new Map(n.members.map(m=>[m.id,m]));
          const ordered=[];
          for(const child of raw.children){
            const member=members.get(child.id);
            if(!member)continue;
            members.delete(child.id);
            ordered.push({...member,weight:child.weight});
          }
          n.members=[...ordered,...members.values()];
        }
        Object.assign(n,{table,raw});
        storyFields.push(n);
      }
    }
    function available(n){
      const ids=n.form?.membership.availableInits;
      return !ids?.length||ids.includes(world);
    }
    function references(id,allWorlds=false){
      const result=db.references(id);
      for(const story of db.items.values()){
        if(story.form&&available(story)){
          const init=node(key('inits',world));
          if(story.id===id)result.outgoing.push({item:init,label:'availableInits'});
          if(init.id===id)result.incoming.push({item:story,label:'availableInits'});
        }
        for(const path of story.links){
          const spot=spots.get(path);
          if(!spot)continue;
          if(story.id===id)result.outgoing.push({item:spot,label:'关联地点'});
          if(spot.id===id)result.incoming.push({item:story,label:'关联地点'});
        }
      }
      for(const {table,raw,id:from} of [...(allWorlds?shared.values():rows()),...storyFields]){
        if(!allWorlds&&!node(from))continue;
        for(const [path,target] of Object.entries(routes[table]||{})){
          const values=path.split('.').reduce((xs,k)=>xs.flatMap(x=>x[k]??[]),[raw]);
          for(const value of values){
            const to=key(target,value);
            if(id===from)result.outgoing.push({item:node(to),label:path,missing:shared.has(to)?'其他世界线 · '+to:'未找到 · '+to});
            if(id===to)result.incoming.push({item:node(from),label:path});
          }
        }
      }
      return result;
    }
    const types=[...db.types,'意群',...new Set(rows().map(n=>n.type))];
    const createTypes=[...db.types.filter(t=>t!=='演出'),...creatable.keys()];
    function create(name,type){
      if(!name.trim()||!createTypes.includes(type))return;
      if(!creatable.has(type))return db.create(name,type);
      const {space,table}=creatable.get(type);
      const field=table==='resourceDefinitions'?'resourceId':'id';
      const title=table==='resourceDefinitions'?'label':'name';
      return record(space,table,type,{[field]:'local-'+serial++,[title]:name.trim()},name.trim());
    }
    function search(term,type){
      const query=term.trim().toLowerCase();
      return db.search(term,type).concat([...rows(),...[...layouts.values()].flatMap(l=>[...l.folders.values()])].filter(n=>(!type||n.type===type)&&
        [n.name,n.id,n.type,n.phase,n.detail].some(v=>v.toLowerCase().includes(query))));
    }
    const canDelete=n=>!!n&&createTypes.includes(n.type);
    const blocked=id=>shared.has(id)&&references(id,true).incoming.length>0;
    function layout(space){
      const graph=workspaceHierarchy(space,db,{rows});
      const cache=['ias','stories'].includes(space)?layouts:sharedLayouts;
      if(!cache.has(space))cache.set(space,folderLayout(space,graph));
      else cache.get(space).sync(graph);
      layouts.set(space,cache.get(space));
      return layouts.get(space);
    }
    for(const space of Object.keys(gallerySpaces))layout(space);
    return {node,rows,layout,available,placeOf,placeLabel,spots,places:db.places,types,createTypes,create,search,references,canDelete,blocked,
      update(id,patch){
        if(!shared.has(id)&&!folder(id))return db.update(id,patch);
        const n=node(id);
        if(patch.name?.trim()){
          n.name=patch.name.trim();
          const field=n.table==='resourceDefinitions'?'label':n.table==='achievements'?'title':'name';
          if(n.raw&&n.space!=='ias'&&field in n.raw)n.raw[field]=n.name;
        }
        if(patch.detail!==undefined)n.detail=patch.detail;
      },
      remove(id){
        if(!canDelete(node(id))||blocked(id))return false;
        return shared.delete(id)||db.remove(id);
      }};
  }
  return {attach};
}
