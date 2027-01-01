import type {Roam,RoamAction} from './roaming'
import {creditGrowth,memoryLimit} from './roaming'
import {episodes,nodePace} from './roaming-content'
import {traitNames} from './translation'

export {memoryLimit}
export type Memory={
 event?:string;target?:string;outcome?:string
 at:number;visit:number;site:string;place:string;title:string;result:string;items:string[]
 thread?:string;resolved?:number;from?:number;echo?:string
}
type Thread={hint:string;tags:string[];text:string;stat:number;amount:number;samePlace?:boolean}
// All destination tags must match. A rule belongs to one completed experience.
export const threads:Record<string,Thread>={
 service:{hint:'回办公室看看',tags:['办公'],text:'出纸口多了一沓新课表。最上面那张写着「谢谢老师修好打印机！」',stat:4,amount:2},
 sortForms:{hint:'经过柜台时留意一下',tags:['柜台'],text:'柜台已经收到了那批整理好的表格。店员照着编号，很快就找到了要的那份。',stat:5,amount:2},
 meetCat:{hint:'在室外找个歇脚处',tags:['室外','休憩'],text:'长椅下面探出一颗熟悉的小脑袋。这次，它自己蹭了过来。',stat:0,amount:3},
 catchBalloon:{hint:'留意室外的人群',tags:['室外','人群'],text:'孩子把那只星形气球系在了书包上，隔着人群朝老师挥手。',stat:3,amount:2},
 tuneRadio:{hint:'去室外听听广播',tags:['室外'],text:'从窗里飘出的校园广播清清楚楚。老师跟着那台旧收音机哼完了最后一句。',stat:3,amount:2},
 stopCart:{hint:'路过室内办公区',tags:['室内','办公'],text:'那辆手推车上的纸箱已经送到了。值日生特地给老师留了一支笔试写。',stat:2,amount:2},
 seed:{hint:'再来这处花盆',tags:[],samePlace:true,text:'上次埋下花种的地方，今天冒出了两片嫩叶。',stat:3,amount:3},
 bookmark:{hint:'再来这处书架',tags:[],samePlace:true,text:'翻到留下书签的那一页，旁边添了一行铅笔字：「我也喜欢这段。」',stat:4,amount:3},
 clock:{hint:'去高处听钟声',tags:['室外','高处'],text:'天台传来准点的钟声。果然，走廊上那只挂钟慢了整整一分钟。',stat:4,amount:1}
}
export function recordMemory(r:Roam,a:RoamAction,text:string,choice?:string){
 const scene=r.session!.scene!,book=r.memories??=[],episode=episodes[a.id],c=a.challenge
 const item=r.items.find(x=>x.id===a.item)
 const end=c?.end,success=end?.kind==='success'||end?.kind==='special'
 const thread=end?(success?a.id:undefined):a.id==='itemUse'?item?.template:a.id
 const title=c?.bound.name??item?.name??a.prepared?.name??nodePace(a.id,0).verb
 const result=a.notFound?'没找到可以互动的对象。':text||a.voice?.ending||episode.challenge?.results.find(x=>x.id===end?.result)?.text||choice||a.voice?.last||episode.lines.at(-1)![1]
 const row:Memory={event:a.id,target:c?.bound.ref,outcome:end?.kind,at:r.completed,visit:scene.serial,site:scene.relation,place:scene.name,title,result,
  items:[...new Set([a.item,a.prepared?.id,...c?.consume??[]].filter((id):id is string=>!!id))]}
 if(!a.notFound&&thread&&Object.hasOwn(threads,thread))row.thread=thread
 // Oldest first, one follow-up per visit. Never spend a memory on an abandoned action.
 if(!a.notFound&&!book.some(x=>x.visit===scene.serial&&x.from)){
  for(const source of book){
   if(!source.thread||!Object.hasOwn(threads,source.thread)||source.resolved||source.visit===scene.serial)continue
   const rule=threads[source.thread]
   if(!rule||rule.samePlace&&source.site!==scene.relation||!rule.tags.every(t=>scene.tags.includes(t)))continue
   source.resolved=row.at
   row.from=source.at
   const gain=creditGrowth(r,rule.stat,rule.amount)
   row.echo=rule.text+' · '+traitNames[rule.stat]+'成长 +'+rule.amount+(gain?'（属性 +'+gain+'）':'')
   break
  }
 }
 book.push(row)
 if(book.length>memoryLimit)book.shift()
 return row.echo
}
