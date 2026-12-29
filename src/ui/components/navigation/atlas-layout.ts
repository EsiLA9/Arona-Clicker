import type {AreaMapDef,AreaMapNodeDef} from '../../../data-services/contracts/area-map';
export type AtlasEntity={kind:'init'|'global-enh';entityId:string};

export function atlasEntity(node:AreaMapNodeDef):AtlasEntity|undefined{
  const a=node.functionalities?.length===1?node.functionalities[0]:undefined;
  return a?.kind==='selectInit'?{kind:'init',entityId:a.initId}:a?.kind==='selectEnhancement'?{kind:'global-enh',entityId:a.enhancementId}:undefined;
}
export function atlasEntities(node:AreaMapNodeDef):AtlasEntity[]{return (node.functionalities??[]).flatMap<AtlasEntity>(a=>a.kind==='selectInit'?[{kind:'init' as const,entityId:a.initId}]:a.kind==='selectEnhancement'?[{kind:'global-enh' as const,entityId:a.enhancementId}]:[])}
/** Only the navigation alias 'main' names the explicit root. Unknown subgraphs stay empty. */
export function atlasDefinition(maps:ReadonlyMap<string,AreaMapDef>,address:string){
  const map=address==='main'?[...maps.values()].find(m=>m.type==='atlas'&&m.atlasRoot):maps.get(address);
  return map?.type==='atlas'?map:undefined;
}
/** Collect all declared identities before filtering visible rows. Derived nodes belong only to this view. */
export function atlasLayout(map:AreaMapDef|undefined,visible:readonly AtlasEntity[],dynamic:boolean,known:(node:AreaMapNodeDef)=>boolean){
  const visibleIds=new Set(visible.map(e=>e.entityId)),declared=new Set<string>();
  for(const node of map?.nodes??[])for(const target of atlasEntities(node))declared.add(target.entityId)
  const used=new Set(map?.nodes.map(n=>n.id));
  const nodes=(map?.nodes??[]).filter(node=>{const targets=atlasEntities(node);if(!known(node))return false;return !!node.reveal?.existence||!targets.length||targets.some(t=>visibleIds.has(t.entityId))});
  const ids=new Set(nodes.map(node=>node.id));
  const edges=(map?.edges??[]).filter(e=>ids.has(e.fromNodeId)&&ids.has(e.toNodeId));
  if(dynamic)for(const kind of ['init','global-enh'] as const){
    const extra=visible.filter(e=>e.kind===kind&&!declared.has(e.entityId)).sort((a,b)=>a.entityId<b.entityId?-1:1);
    let previous=nodes.filter(n=>atlasEntity(n)?.kind===kind).slice(-1)[0]?.id;
    extra.forEach(({entityId},i)=>{
      let id='derived:'+kind+':'+entityId;while(used.has(id))id='derived:'+id;used.add(id);
      const x=(kind==='init'?125:600)+(i%4)*70,y=555+Math.floor(i/4)*80;
      nodes.push({id,position:{x,y},appearance:{size:32,art:{kind:'shape',shape:'circle'},compensateScale:true},
        functionalities:[kind==='init'?{id:'main',kind:'selectInit',initId:entityId}:{id:'main',kind:'selectEnhancement',enhancementId:entityId}]});
      if(previous)edges.push({fromNodeId:previous,toNodeId:id,ground:true});previous=id;
    });
  }
  return {nodes,edges};
}
