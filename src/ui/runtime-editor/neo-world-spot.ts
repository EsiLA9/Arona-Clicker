import type { AuthoringProjectIndex } from '../../data-services/authoring/authoring-project-index';

const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

export function neoSpotAreaChoices(index:AuthoringProjectIndex|undefined,owner:string,_spot:Record<string,unknown>){
  if(!index)return [];
  const ids=new Set(index.candidates('areas').map(row=>row.declaration.key).filter((id):id is string=>!!id));
  return [...ids].flatMap(id=>{
    const result=index.resolveReference(owner,['areas'],id);
    return index.candidates('areas',id).length===1&&result.kind==='unique'
      ?[{value:id,label:result.row.declaration.name||id,disabled:false}]:[];
  });
}

/** Changing the owner never automatically edits another area's default list. */
export function validateNeoSpotAreaField(index:AuthoringProjectIndex|undefined,owner:string,spot:Record<string,unknown>,next:string,revision?:number):string|undefined{
  if(next===spot.areaId)return;
  if(!index||typeof spot.id!=='string')return '当前作者关系尚未就绪，请重新选择。';
  const current=index.resolve({recordId:owner,table:'spots',key:spot.id});
  if(current.kind!=='unique'||revision!==undefined&&current.row.revision!==revision)return '当前设施声明或作者修订已变化，请重新选择。';
  if(!neoSpotAreaChoices(index,owner,spot).some(row=>row.value===next))
    return '所选区域不存在、目标不唯一或作者范围未覆盖。';
  for(const row of index.candidates('areas')){
    const area=row.declaration.record.value,id=row.declaration.key;
    if(id!==next&&object(area)&&Array.isArray(area.defaultSpots)&&area.defaultSpots.includes(spot.id))
      return '旧区域默认名单仍引用本设施，请先处理：'+id;
  }
}
