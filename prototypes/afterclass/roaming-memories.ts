import type {Roam,RoamAction} from './roaming'
import {memoryLimit} from './roaming'
import {episodes,nodePace} from './roaming-content'
import {itemEcho} from './roaming-belongings'

export {memoryLimit}
export type Memory={
 event?:string;target?:string;outcome?:string
 at:number;visit:number;site:string;place:string;title:string;result:string;items:string[]
 thread?:string;resolved?:number;from?:number;echo?:string
}
export type Thread={hint:string;opening:string;action:string;verb:string;text:string;stat:number;amount:number}&({scope:'same-site'}|{scope:'tags';tags:string[]})
// The effect owner declares its own follow-up, including the destination scope.
export function threadFor(id:string){return episodes[id]?.echo??itemEcho(id)}
/** A read-only candidate. At most one oldest unresolved thread can compete per visit. */
export function followUpSource(r:Roam){
 const scene=r.session?.scene,book=r.memories??[]
 if(!scene||r.session?.anchor!==2||book.some(x=>x.visit===scene.serial&&x.from))return
 return book.find(source=>{
  if(!source.thread||source.resolved||source.visit===scene.serial)return false
  const rule=threadFor(source.thread)
  return !!rule&&(rule.scope==='same-site'?source.site===scene.relation:rule.tags.every(t=>scene.tags.includes(t)))
 })
}
export function recordMemory(r:Roam,a:RoamAction,text:string,choice?:string){
 const scene=r.session!.scene!,book=r.memories??=[],episode=episodes[a.id],c=a.challenge
 const item=r.items.find(x=>x.id===a.item)
 const end=c?.end,success=end?.kind==='success'||end?.kind==='special'
 const thread=end?(success?a.id:undefined):episode.behavior?.kind==='use-item'?item?.template:a.id
 const title=c?.bound.name??item?.name??a.prepared?.name??nodePace(a.id,0).verb
 const result=a.notFound?'没找到可以互动的对象。':text||a.voice?.ending||episode.challenge?.results.find(x=>x.id===end?.result)?.text||choice||a.voice?.last||episode.lines.at(-1)![1]
 const row:Memory={event:a.id,target:c?.bound.ref,outcome:end?.kind,at:r.completed,visit:scene.serial,site:scene.relation,place:scene.name,title,result,
  items:[...new Set([a.item,a.prepared?.id,...c?.consume??[]].filter((id):id is string=>!!id))]}
 if(!a.notFound&&thread&&threadFor(thread))row.thread=thread
 // Only completion of the actual follow-up entry closes its bound source.
 if(episode.behavior?.kind==='follow-up'){
  const thread=episode.behavior.thread,source=book.find(m=>m.at===a.followFrom&&m.thread===thread)
  if(!source||source.resolved)throw Error('回访线索已失效')
  source.resolved=row.at;row.from=source.at;row.echo=threadFor(source.thread!)!.text
  row.items=[...source.items]
 }
 book.push(row)
 if(book.length>memoryLimit)book.shift()
}
