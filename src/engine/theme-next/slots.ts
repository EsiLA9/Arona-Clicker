import { parseLiteral } from './color';
import { fail,ok,type Color,type Issue,type PaintColor,type Result,type Slot } from './types';
export type SlotResolution = Readonly<{values:ReadonlyMap<string,Color>;results:ReadonlyMap<string,Result<Color>>;issues:readonly Issue[]}>;
/** Resolve within one owner's declaration only; repeated IDs invalidate all entries of that ID. */
export function resolveSlots(palette:readonly Slot[],ownerId:string):SlotResolution{
  const index=new Map<string,Slot>(), duplicates=new Set<string>();
  for(const slot of palette){
    if(index.has(slot.id))duplicates.add(slot.id);
    index.set(slot.id,slot);
  }
  const results=new Map<string,Result<Color>>();
  const resolve=(id:string,chain:readonly string[]):Result<Color>=>{
    const refs=[...chain,id],location={ownerId,path:'palette.'+id};
    if(chain.includes(id))return fail('slot-cycle',location,refs);
    if(duplicates.has(id))return fail('slot-duplicate',location,refs);
    if(!id)return fail('slot-empty-id',location,refs);
    const entry=index.get(id);
    if(!entry)return fail('slot-missing',location,refs);
    if(entry.enabled===false)return fail('slot-disabled',location,refs);
    // Preserve the full caller chain for failure diagnostics; cache only successful values.
    const cached=results.get(id);
    if(cached?.ok)return cached;
    if(entry.color.kind==='slot')return resolve(entry.color.id,refs);
    const outcome=parseLiteral(entry.color.hex,location);
    return outcome.ok?outcome:{ok:false,issue:{...outcome.issue,refs:[...refs,...outcome.issue.refs]}};
  };
  const issues:Issue[]=[],values=new Map<string,Color>();
  for(const id of index.keys()){
    const result=resolve(id,[]);results.set(id,result);
    if(result.ok)values.set(id,result.value);
    else issues.push(result.issue);
  }
  return {values,results,issues};
}
export function resolvePaintColor(paint:PaintColor,slots:SlotResolution,ownerId:string,path:string):Result<Color>{
  const loc={ownerId,path};
  if(paint.kind==='literal')return parseLiteral(paint.hex,loc);
  const result=slots.results.get(paint.id);
  if(!result)return fail('slot-missing',loc,[paint.id]);
  return result.ok?ok(result.value):{ok:false,issue:{...result.issue,...loc}};
}
