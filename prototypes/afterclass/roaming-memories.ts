import type {Roam,RoamAction,GrowthFeedback} from './roaming'
import {creditGrowthFeedback,memoryLimit} from './roaming'
import {episodes,nodePace} from './roaming-content'
import {itemEcho} from './roaming-belongings'
import {traitNames} from './translation'

export {memoryLimit}
export type Memory={
 event?:string;target?:string;outcome?:string
 at:number;visit:number;site:string;place:string;title:string;result:string;items:string[]
 thread?:string;resolved?:number;from?:number;echo?:string
}
export type Thread={hint:string;text:string;stat:number;amount:number}&({scope:'same-site'}|{scope:'tags';tags:string[]})
// The effect owner declares its own follow-up, including the destination scope.
export function threadFor(id:string){return episodes[id]?.echo??itemEcho(id)}
export function recordMemory(r:Roam,a:RoamAction,text:string,choice?:string){
 let feedback:GrowthFeedback|undefined
 const scene=r.session!.scene!,book=r.memories??=[],episode=episodes[a.id],c=a.challenge
 const item=r.items.find(x=>x.id===a.item)
 const end=c?.end,success=end?.kind==='success'||end?.kind==='special'
 const thread=end?(success?a.id:undefined):episode.behavior?.kind==='use-item'?item?.template:a.id
 const title=c?.bound.name??item?.name??a.prepared?.name??nodePace(a.id,0).verb
 const result=a.notFound?'没找到可以互动的对象。':text||a.voice?.ending||episode.challenge?.results.find(x=>x.id===end?.result)?.text||choice||a.voice?.last||episode.lines.at(-1)![1]
 const row:Memory={event:a.id,target:c?.bound.ref,outcome:end?.kind,at:r.completed,visit:scene.serial,site:scene.relation,place:scene.name,title,result,
  items:[...new Set([a.item,a.prepared?.id,...c?.consume??[]].filter((id):id is string=>!!id))]}
 if(!a.notFound&&thread&&threadFor(thread))row.thread=thread
 // Oldest first, one follow-up per visit. Never spend a memory on an abandoned action.
 if(!a.notFound&&!book.some(x=>x.visit===scene.serial&&x.from)){
  for(const source of book){
   if(!source.thread||!threadFor(source.thread)||source.resolved||source.visit===scene.serial)continue
   const rule=threadFor(source.thread)
   if(!rule||(rule.scope==='same-site'?source.site!==scene.relation:!rule.tags.every(t=>scene.tags.includes(t))))continue
   source.resolved=row.at
   row.from=source.at
   feedback=creditGrowthFeedback(r,rule.stat,rule.amount)
   const gain=feedback.points
   row.echo=rule.text+' · '+traitNames[rule.stat]+'成长 +'+rule.amount+(gain?'（属性 +'+gain+'）':'')
   break
  }
 }
 book.push(row)
 if(book.length>memoryLimit)book.shift()
 return row.echo&&feedback?{text:row.echo,growth:feedback}:undefined
}
