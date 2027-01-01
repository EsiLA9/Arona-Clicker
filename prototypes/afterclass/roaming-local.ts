import {choose} from './roaming-random'
export type LocalValue={id:string;name:string;weight:number;tags?:string[];requires?:Record<string,string[]>;environment?:string[];requiresTags?:string[]}
export type LocalSlot={id:string;optional?:boolean;values:LocalValue[]}
export type LocalTemplate={slots:LocalSlot[]}
export type LocalBinding=Record<string,{id:string;name:string;tags:string[]}>
export function compileLocal(template:LocalTemplate){
 const seen=new Set<string>()
 if(template.slots.length>16)throw Error('局部生成超过 16 槽')
 for(const slot of template.slots){
  if(!/^[a-z][a-z0-9-]*$/i.test(slot.id)||seen.has(slot.id))throw Error('局部槽标识无效：'+slot.id)
  const ids=new Set<string>()
  for(const v of slot.values){
   if(!v.id||ids.has(v.id)||!v.name||!Number.isFinite(v.weight)||v.weight<0||Object.keys(v.requires??{}).some(k=>!seen.has(k)))throw Error('局部值无效：'+slot.id+'/'+v.id)
   ids.add(v.id)
  }
  seen.add(slot.id)
 }
 return template
}
/** Existence checks never consume randomness. Only selected candidates do. */
export function localPlan(template:LocalTemplate,tags:readonly string[]){
 const slots=template.slots,memo=new Map<string,boolean>(),relevant=slots.map((_,i)=>new Set(slots.slice(i).flatMap(s=>s.values.flatMap(v=>Object.keys(v.requires??{})))))
 let checked=0
 const options=(i:number,bound:LocalBinding)=>slots[i].values.filter(v=>{
  if(++checked>100000)throw Error('局部生成可行性预算已耗尽')
  return v.weight>0&&v.environment?.every(t=>tags.includes(t))!==false&&v.requiresTags?.every(t=>Object.values(bound).some(v=>v.tags.includes(t)))!==false&&Object.entries(v.requires??{}).every(([k,allowed])=>allowed.includes(bound[k]?.id))
 })
 const add=(bound:LocalBinding,id:string,v:LocalValue):LocalBinding=>({...bound,[id]:{id:v.id,name:v.name,tags:[...v.tags??[]]}})
 const feasible=(i:number,bound:LocalBinding):boolean=>{
  if(i>=slots.length)return true
  const localTags=slots.slice(i).some(s=>s.values.some(v=>v.requiresTags?.length))?[...new Set(Object.values(bound).flatMap(v=>v.tags))].sort():[]
  const key=JSON.stringify([i,localTags,...Object.entries(bound).filter(([k])=>relevant[i].has(k)).map(([k,v])=>[k,v.id])])
  if(memo.has(key))return memo.get(key)!
  const slot=slots[i],ok=options(i,bound).some(v=>feasible(i+1,add(bound,slot.id,v)))||(slot.optional===true&&feasible(i+1,bound))
  memo.set(key,ok);return ok
 }
 return {allowed:feasible(0,{}),bind(random:()=>number){
  let result:LocalBinding={}
  for(const [i,slot] of slots.entries()){
   const v=choose(options(i,result).filter(v=>feasible(i+1,add(result,slot.id,v))),random)
   if(v)result=add(result,slot.id,v)
   else if(!slot.optional)throw Error('无法绑定局部槽：'+slot.id)
  }
  return result
 },get checked(){return checked}}
}
export const localText=(text:string,local?:LocalBinding)=>text.replace(/\{([a-z][a-z0-9-]*)\}/gi,(whole,key)=>local?.[key]?.name??whole)

export function validLocal(template:LocalTemplate,bound:LocalBinding|undefined,tags:readonly string[]){
 if(!bound||typeof bound!=='object'||Array.isArray(bound))return false
 const seen:LocalBinding={}
 for(const slot of template.slots){
  const row=bound[slot.id]
  if(!row){if(!slot.optional)return false;continue}
  const v=slot.values.find(v=>v.id===row.id)
  if(!v||typeof row.name!=='string'||!Array.isArray(row.tags)||row.tags.some(x=>typeof x!=='string')||v.environment?.every(t=>tags.includes(t))===false||v.requiresTags?.every(t=>Object.values(seen).some(x=>x.tags.includes(t)))===false||!Object.entries(v.requires??{}).every(([k,values])=>values.includes(seen[k]?.id)))return false
  seen[slot.id]=row
 }
 return Object.keys(seen).length===Object.keys(bound).length
}
