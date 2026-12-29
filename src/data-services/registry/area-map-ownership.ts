import type { AreaMapDef } from '../contracts/area-map';
import type { AreaDef } from '../contracts/world';

/** Map ownership is independent of the current viewer and never crosses Atlas.
 * Legacy maps can prove their sole owner through declared Area and map links. */
export function resolveAreaMapOwners(maps:ReadonlyMap<string,AreaMapDef>,areas:ReadonlyMap<string,AreaDef>) {
  const owners=new Map<string,Set<string>>();
  const links=new Map<string,Set<string>>();
  const add=(mapId:string,initId:string|undefined)=>{if(initId)owners.get(mapId)?.add(initId)};
  for(const map of maps.values()){
    if(map.type==='atlas')continue;
    owners.set(map.id,new Set());links.set(map.id,new Set());
  }
  for(const area of areas.values())if(area.navigationMapId)add(area.navigationMapId,area.initId);
  for(const map of maps.values()){
    if(!owners.has(map.id))continue;
    add(map.id,map.initId);
    for(const node of map.nodes)for(const f of node.functionalities??[]){
      if(f.kind==='attemptAreaTravel')add(map.id,areas.get(f.areaId)?.initId);
      if(f.kind==='openMap'&&owners.has(f.mapId)){links.get(map.id)!.add(f.mapId);links.get(f.mapId)!.add(map.id);}
    }
  }
  const seen=new Set<string>(),result=new Map<string,ReadonlySet<string>>();
  for(const id of owners.keys()){
    if(seen.has(id))continue;
    const component=[id],set=new Set<string>();seen.add(id);
    for(let index=0;index<component.length;index++){
      const next=component[index];
      for(const owner of owners.get(next)!)set.add(owner);
      for(const linked of links.get(next)!)if(!seen.has(linked)){seen.add(linked);component.push(linked);}
    }
    for(const next of component)result.set(next,set);
  }
  return result;
}
export function areaMapOwner(maps:ReadonlyMap<string,AreaMapDef>,areas:ReadonlyMap<string,AreaDef>,id:string):string|undefined {
  const map=maps.get(id);
  if(!map||map.type==='atlas')return;
  if(map.initId)return map.initId; // Registry validates declared owner on adoption and replacement.
  const owners=resolveAreaMapOwners(maps,areas).get(id);
  return owners?.size===1?[...owners][0]:undefined;
}
