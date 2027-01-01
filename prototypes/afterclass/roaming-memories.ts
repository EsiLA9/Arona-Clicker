import {localText} from './roaming-local'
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
export type Opportunity=Memory & {thread:string}
export function currentOpportunities(r:Roam):Opportunity[]{
 return r.opportunities??(r.memories??[]).filter((m):m is Opportunity=>!!m.thread&&!m.resolved)
}
export function migrateOpportunities(r:Roam){
 if(!r.opportunities)r.opportunities=currentOpportunities(r).map(m=>structuredClone(m))
 return r.opportunities
}
const indices=new WeakMap<Opportunity[],Map<string,Opportunity[]>>()
function index(book:Opportunity[]){
 let map=indices.get(book);if(map)return map
 map=new Map()
 for(const source of book){
  const rule=threadFor(source.thread);if(!rule)continue
  const key=rule.scope==='same-site'?'site:'+source.site:'tag:'+rule.tags[0]
  const rows=map.get(key)??[];rows.push(source);map.set(key,rows)
 }
 indices.set(book,map);return map
}
/** Matching sources, independent of the cropped history. */
export function followUpCandidates(r:Roam,counter?:{checked:number}){
 const scene=r.session?.scene
 if(!scene||r.session?.anchor!==2||scene.followUsed||(r.memories??[]).some(x=>x.visit===scene.serial&&x.from))return []
 const map=index(currentOpportunities(r)),candidates=new Map<number,Opportunity>()
 for(const key of ['site:'+(scene.siteKey??scene.relation),...scene.tags.map(t=>'tag:'+t),'tag:undefined'])for(const source of map.get(key)??[])candidates.set(source.at,source)
 return [...candidates.values()].sort((a,b)=>a.at-b.at).filter(source=>{
  if(counter)counter.checked++
  if(source.resolved||source.visit===scene.serial)return false
  const rule=threadFor(source.thread)
  return !!rule&&(rule.scope==='same-site'?source.site===(scene.siteKey??scene.relation):rule.tags.every(t=>scene.tags.includes(t)))
 })
}
export function followUpSource(r:Roam,counter?:{checked:number}){return followUpCandidates(r,counter)[0]}
export function recordMemory(r:Roam,a:RoamAction,text:string,choice?:string){
 const opportunities=migrateOpportunities(r),scene=r.session!.scene!,book=r.memories??=[],episode=episodes[a.id],c=a.challenge
 const item=r.items.find(x=>x.id===a.item)
 const end=c?.end,success=end?.kind==='success'||end?.kind==='special'
 const thread=end?(success?a.id:undefined):episode.behavior?.kind==='use-item'?item?.template:a.id
 const title=c?.bound.name??item?.name??a.prepared?.name??localText(episode.title??nodePace(a.id,0).verb,a.local)
 const result=a.notFound?'没找到可以互动的对象。':text||a.voice?.ending||episode.challenge?.results.find(x=>x.id===end?.result)?.text||choice||a.voice?.last||a.branch?.last||localText(episode.lines.at(-1)![1],a.local)
 const row:Memory={event:a.id,target:c?.bound.ref,outcome:end?.kind,at:r.completed,visit:scene.serial,site:(scene.siteKey??scene.relation),place:scene.name,title,result,
  items:[...new Set([a.item,a.prepared?.id,...c?.consume??[]].filter((id):id is string=>!!id))]}
 if(!a.notFound&&thread&&threadFor(thread)){row.thread=thread;opportunities.push({...row,thread});indices.delete(opportunities)}
 // Only completion of the actual follow-up entry closes its bound source.
 if(episode.behavior?.kind==='follow-up'){
  const thread=episode.behavior.thread,source=opportunities.find(m=>m.at===a.followFrom&&m.thread===thread)
  if(!source||source.resolved)throw Error('回访线索已失效')
  source.resolved=row.at;const history=book.find(m=>m.at===source.at);if(history)history.resolved=row.at;row.from=source.at;row.echo=threadFor(source.thread!)!.text
  scene.followUsed=true;r.opportunities=opportunities.filter(m=>m!==source)
  row.items=[...source.items]
 }
 book.push(row)
 if(book.length>memoryLimit)book.shift()
}
