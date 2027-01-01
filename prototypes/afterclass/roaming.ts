import {choose} from './roaming-random'
export {choose} from './roaming-random'
import {validCue,type Cue,type Receipt} from './roaming-pace'
import {validReplies,type VoiceState,type Recent} from './roaming-replies'
import type {Memory} from './roaming-memories'
import type {ChallengeState} from './challenge-runtime'
import {catalogFor as roamCatalogFor,type Catalog,normalCatalog,spotSizes,composeSite,type Pool,type SpotSize,type Member} from './roaming-catalog'
import {viewpoint,validCheckOpponent,validCheckCard,validCheck,type Check} from './roaming-check'
import {validItem,type Belonging,type Amenity} from './roaming-belongings'
export {viewpoint} from './roaming-check'
export type Frame={pool:string,via?:string,visits:number,enteredAtVisits?:number,used:Record<string,number>,last:Record<string,number>,exhausted:string[]}
export type SiteSnapshot={serial:number,size?:SpotSize,limit?:number,relation:string,place:string,name:string,tags:string[],stack:Frame[],poolRecords?:Record<string,Frame>,localPools?:Pool[],energy?:number;capacity?:number;amenities?:Amenity[];checkBonus?:number[]}
/** Energy belongs to a visit, not to the permanent teacher attributes. */
export function sceneCapacity(scene:Pick<SiteSnapshot,'tags'|'capacity'>){return scene.capacity??(scene.tags.includes('灯会')?100:scene.tags.includes('休憩')?76:scene.tags.includes('设备')?96:88)}
export function sceneEnergy(scene:SiteSnapshot){return {max:sceneCapacity(scene),left:scene.energy??sceneCapacity(scene)}}
export type RoamAction={branch?:import('./roaming-story').BranchState;local?:import('./roaming-local').LocalBinding;voice?:VoiceState;serial:number,id:string,member:string,beat:number,challenge?:ChallengeState;notFound?:boolean;nodeTaps?:number,choice?:string,student?:number,item?:string,followFrom?:number,checks?:Record<string,Check>,prepared?:Belonging}
export type RoamSession={cue?:Cue;receipts?:Receipt[];leaving?:boolean;inputSeq?:number;anchor:number,fixedCompleted?:number,rng?:number,lastEvent?:string,viewer:'teacher',profile:string,node:string|null,scene:SiteSnapshot|null,action:RoamAction|null,companions:number[],joined:Record<number,{source:string,site?:string,at:number}>,auto:boolean,paused:boolean,blocked?:boolean,note:string}
export const memoryLimit=64
export type Roam={recentReplies?:Recent[];memories?:Memory[],teacherStats:number[],teacherGrowth:number[],lines:number,optIn:boolean,items:Belonging[],absent:number[],season:boolean,cohort:number,preferred?:string,requested?:string,lastCheck?:Check,rng:number,completed:number,sequence:number,session:RoamSession|null,fixed?:Record<number,RoamSession>,history:string[],facts:string[]}
export function freshRoam(seed:number,cohort=0):Roam{return {teacherStats:[...viewpoint.stats],teacherGrowth:[0,0,0,0,0,0],lines:0,cohort,season:false,items:[],absent:[],optIn:false,rng:seed>>>0,completed:0,sequence:0,session:null,history:[],facts:[]}}
export function enterRoam(r:Roam,profile=normalCatalog.p.id,anchor=2){if(r.session)return r.session;r.sequence++;return r.session=( {anchor,viewer:'teacher',profile,node:null,scene:null,action:null,companions:[],joined:{},auto:false,paused:false,note:''} )}
/** Region changes suspend stationary reading, but a real walk ends on leaving 夏莱. */
export function parkRoam(r:Roam){
 const s=r.session;if(!s)return
 if(s.anchor!==2)(r.fixed??={})[s.anchor]=s
 r.session=null
}
export function enterFixed(r:Roam,anchor:number,profile:string){
 if(r.session?.anchor!==anchor)parkRoam(r)
 if(r.session)return r.session
 const saved=r.fixed?.[anchor]
 if(saved){delete r.fixed![anchor];r.session=saved;return saved}
 const s=enterRoam(r,profile,anchor);s.rng=(r.rng^Math.imul(anchor+1,0x9e3779b9))>>>0;return s
}
export const companionLimit=2
export const growthSlot=6
export const growthClicksPerUnit=4
/** Only committed encounters credit progress. Each full slot is one raw point. */
export function creditGrowth(r:Roam,stat:number,amount:number){
 const progress=r.teacherGrowth[stat]+amount,points=Math.min(Math.floor(progress/growthSlot),Number.MAX_SAFE_INTEGER-r.teacherStats[stat])
 r.teacherStats[stat]+=points;r.teacherGrowth[stat]=progress%growthSlot
 return points
}
/** Historical UI receipt: capture the actual committed slot transition once. */
export type GrowthFeedback={stat:number;before:number;after:number;amount:number;points:number;valueBefore?:number}
export function creditGrowthFeedback(r:Roam,stat:number,amount:number):GrowthFeedback{
 const before=r.teacherGrowth[stat],valueBefore=r.teacherStats[stat],points=creditGrowth(r,stat,amount)
 return {stat,before,after:r.teacherGrowth[stat],amount,points,valueBefore}
}
export function validGrowthFeedback(x:unknown):x is GrowthFeedback{
 if(!x||typeof x!=='object')return false
 const g=x as GrowthFeedback
 return [g.stat,g.before,g.after,g.amount,g.points].every(Number.isSafeInteger)&&g.stat>=0&&g.stat<6&&g.before>=0&&g.before<growthSlot&&g.after>=0&&g.after<growthSlot&&g.amount>0&&g.points>=0&&(g.valueBefore===undefined||Number.isSafeInteger(g.valueBefore)&&g.valueBefore>=0&&Number.isSafeInteger(g.valueBefore+g.points))
}
export function resumable(x:unknown):x is Roam{
 if(!x||typeof x!=='object')return false;const r=x as Roam
 if(!validReplies(r))return false
 if(r.memories!==undefined&&(!Array.isArray(r.memories)||r.memories.length>memoryLimit||r.memories.some(m=>
  !m||!Number.isSafeInteger(m.at)||m.at<1||m.at>r.completed||!Number.isSafeInteger(m.visit)||
  [m.place,m.site,m.title,m.result].some(v=>typeof v!=='string')||!Array.isArray(m.items)||m.items.some(id=>typeof id!=='string')||
  [m.thread,m.echo].some(v=>v!==undefined&&typeof v!=='string')||
  [m.resolved,m.from].some(v=>v!==undefined&&!Number.isSafeInteger(v)))))return false
 if(!Array.isArray(r.teacherStats)||r.teacherStats.length!==6||r.teacherStats.some(n=>!Number.isSafeInteger(n)||n<0)||!Array.isArray(r.teacherGrowth)||r.teacherGrowth.length!==6||r.teacherGrowth.some(n=>!Number.isSafeInteger(n)||n<0||n>=growthSlot)||!Number.isSafeInteger(r.rng)||r.rng<0||r.rng>0xffffffff||!Number.isSafeInteger(r.sequence)||r.sequence<0||!Number.isSafeInteger(r.completed)||r.completed<0||!Array.isArray(r.history)||!Array.isArray(r.facts)||!Array.isArray(r.items)||!Array.isArray(r.absent)||r.items.some(x=>!validItem(x))||new Set(r.items.map(x=>x.id)).size!==r.items.length)return false
 if(r.fixed&&Object.entries(r.fixed).some(([area,s])=>!['0','1'].includes(area)||s.anchor!==Number(area)||!resumable({...r,fixed:undefined,session:s})))return false
 const s=r.session;if(s&&((s.rng!==undefined&&(!Number.isSafeInteger(s.rng)||s.rng<0||s.rng>0xffffffff))||
  (s.fixedCompleted!==undefined&&(!Number.isSafeInteger(s.fixedCompleted)||s.fixedCompleted<0))||
  (s.cue!==undefined&&(!validCue(s.cue)||s.cue.line>r.lines))||
  (s.inputSeq!==undefined&&(!Number.isSafeInteger(s.inputSeq)||s.inputSeq<0))||
  (s.receipts!==undefined&&(!Array.isArray(s.receipts)||s.receipts.length>12||s.receipts.some(x=>!x||!['result','team','reward','echo','check'].includes(x.phase)||typeof x.kind!=='string'||!Array.isArray(x.row)||!Number.isInteger(x.row[0])||typeof x.row[1]!=='string'||(x.checkCard!==undefined&&(!validCheckCard(x.checkCard)||typeof x.checkCard.effect!=='string'))||(x.check!==undefined&&!validCheck(x.check))||(x.checkOpponent!==undefined&&!validCheckOpponent(x.checkOpponent)))))))return false
 return s===null||!!s&&s.viewer==='teacher'&&[0,1,2].includes(s.anchor)&&typeof s.profile==='string'&&Array.isArray(s.companions)&&(!s.scene||Array.isArray(s.scene.tags)&&(s.scene.size===undefined||Object.hasOwn(spotSizes,s.scene.size))&&(s.scene.limit===undefined||Number.isSafeInteger(s.scene.limit)&&s.scene.limit>=1)&&(s.scene.energy===undefined||Number.isSafeInteger(s.scene.energy)&&s.scene.energy>=0&&s.scene.energy<=sceneCapacity(s.scene))&&Array.isArray(s.scene.stack)&&s.scene.stack.every(f=>Array.isArray(f.exhausted)&&!!f.used&&!!f.last))&&(!s.action||!!s.scene&&Number.isSafeInteger(s.action.beat)&&Number.isSafeInteger(s.action.serial)&&(s.action.followFrom===undefined||Number.isSafeInteger(s.action.followFrom)&&s.action.followFrom>0)&&(s.action.checks===undefined||Object.values(s.action.checks).every(validCheck))&&(s.action.nodeTaps===undefined||Number.isSafeInteger(s.action.nodeTaps)&&s.action.nodeTaps>=0&&s.action.nodeTaps<=8))
}
export function draw(r:Pick<Roam,'rng'>&Partial<Pick<Roam,'session'>>){const s=r.session;if(s&&s.anchor!==2&&s.rng!==undefined){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng/0x100000000}r.rng=(Math.imul(r.rng,1664525)+1013904223)>>>0;return r.rng/0x100000000}
const frame=(pool:string,via?:string):Frame=>({pool,via,visits:0,used:{},last:{},exhausted:[]})
export type Directive={node?:string,site?:string,excludeSites?:string[],pool?:string,member?:string,leave?:boolean,reroll?:boolean}
export type Eligible=(entry:string)=>boolean
export function memberFits(m:Member,scene:SiteSnapshot){return (!m.sizes||m.sizes.includes(scene.size??'medium'))&&(!m.tags||m.tags.every(t=>scene.tags.includes(t)))}
const routeEdges=(r:Roam,c:Catalog,node:string|null)=>node?(c.nodes.get(node)?.edges??[]).filter(x=>!x.requires||r.facts.includes(x.requires)):[{to:c.p.start,weight:1}]
const routeSites=(r:Roam,c:Catalog,node:string,exclude:string[]=[])=> (c.groups.get(node)??[]).filter(x=>!exclude.includes(x.id)&&(!x.requires||r.facts.includes(x.requires)))
/** A read-only preview of real weighted routes, without sampling or changing the visit. */
export function roamingTargets(r:Roam,c:Catalog){
 const nodes=[...new Set(routeEdges(r,c,r.session?.node??null).filter(e=>e.weight>0).map(e=>e.to))]
 return nodes.flatMap(node=>routeSites(r,c,node).filter(site=>site.weight>0).map(site=>({id:site.id,name:site.name??c.places.get(site.place)!.name,tags:[...new Set([...c.places.get(site.place)!.tags,...site.tags??[]])]})))
}
export function selectStep(r:Roam,c:Catalog=normalCatalog,d:Directive={},eligible:Eligible=()=>true,counters?:{members:number,emptyPops:number}):string{
 const s=r.session;if(!s||s.profile!==c.p.id||!!c.p.stationary!==(s.anchor!==2))return '配置不可用';if(s.action)return '请先结束眼前的事'
 if(d.leave){if(!s.scene)return '眼前没有场所';s.scene=null;return '离开现场'}
 if(!s.scene&&(d.member||d.reroll)||s.scene&&!d.reroll&&(d.node||d.site||d.excludeSites))return '指令不属于当前现场'
 if(s.scene&&d.pool&&!d.reroll)return d.pool===s.scene.stack[0]?.pool?'指定候选池：'+d.pool:'不能在此时切入这个候选池'
 const rand=()=>draw(r)
 if(!s.scene||d.reroll){
  const edges=(d.reroll&&s.node?[{to:s.node,weight:1}]:routeEdges(r,c,s.node)).filter(e=>e.weight>0&&routeSites(r,c,e.to,d.excludeSites).some(x=>x.weight>0&&(!d.site||x.id===d.site)))
  const node=(d.node?edges.find(x=>x.to===d.node):choose(edges,rand))?.to
  if(!node)return '没有可走的活动路线'
  const sites=routeSites(r,c,node,d.excludeSites).filter(x=>x.weight>0)
  const site=d.site?sites.find(x=>x.id===d.site):choose(sites,rand)
  if(!site)return '这里没有符合要求的场所'
  const place=c.places.get(site.place)!
  const modifier=choose(place.modifiers??[],rand)
  const variant=choose(site.sizes??[],rand),size=variant?.size??'medium',factor=spotSizes[size].factor
  const tags=[...new Set([...place.tags,...site.tags??[],...modifier?.tags??[],...variant?.tags??[]])]
  const baseRoot=modifier?.pool??site.pool,composed=composeSite(c,site,baseRoot,tags),root=composed?.root??baseRoot;if(d.pool&&d.pool!==root)return '没有匹配的候选池'
  const energy=Math.max(1,Math.round(site.energy*factor)),limit=Math.max(1,Math.round(c.pools.get(baseRoot)!.limit*factor))
  s.node=node;s.scene={serial:++r.sequence,...(variant?{size,limit}:{}),relation:site.id,place:place.id,name:(modifier?.prefix??'')+(site.name??place.name),tags,stack:[frame(root)],...(composed?{localPools:composed.pools,limit}:{}),energy,capacity:energy,...(site.amenities?{amenities:[...site.amenities]}:{}),...(site.checkBonus?{checkBonus:[...site.checkBonus]}:{})}
  return '到达'+s.scene.name
 }
 const scene=s.scene
 if(sceneEnergy(scene).left===0){s.scene=null;return '离开'+scene.name+'（精力耗尽）'}
 // The selected path is the count identity; shared pool definitions do not share visits.
 const poolFor=(id:string)=>scene.localPools?.find(p=>p.id===id)??c.pools.get(id)
 const stack=scene.stack.map(f=>structuredClone(f)),records=structuredClone(scene.poolRecords??{})
 const path=(frames:Frame[])=>JSON.stringify(frames.map(f=>[f.pool,f.via??'']))
 const remembered=(frames:Frame[],pool:string,via:string)=>{
  const fresh=frame(pool,via)
  const previous=structuredClone(records[path([...frames,fresh])]??fresh);previous.enteredAtVisits=previous.visits;return previous
 }
 const classification=(frames:Frame[])=>frames.findIndex(f=>poolFor(f.pool)?.mode==='classification')
 let visits=0
 const legal=new Map<string,boolean>()
 const fits=(f:Frame,m:Member,stationary:boolean)=>{
  if(++visits>100000)throw Error('候选检查预算已耗尽')
  if(counters)counters.members++
  if(!(m.weight>0)||f.exhausted.includes(m.id)||(f.used[m.id]??0)>=(m.max??Infinity)||f.last[m.id]!==undefined&&(s.anchor===2?r.completed:s.fixedCompleted??0)-f.last[m.id]<(m.cooldown??0)||!memberFits(m,scene))return false
  if(m.kind==='entry'){
   if(stationary&&m.ref===s.lastEvent)return false
   if(!legal.has(m.ref))legal.set(m.ref,eligible(m.ref))
   return legal.get(m.ref)!
  }
  return true
 }
 const limit=(frames:Frame[])=>frames.length===1?scene.limit??poolFor(frames[0].pool)!.limit:poolFor(frames.at(-1)!.pool)!.limit
 const any=(frames:Frame[]):boolean=>{
  const f=frames.at(-1)!,p=poolFor(f.pool)
  if(!p||frames.length>32||f.visits>=limit(frames))return false
  return p.members.some(m=>fits(f,m,false)&&(m.kind==='entry'||any([...frames,remembered(frames,m.ref,m.id)])))
 }
 const seed=r.rng,sessionSeed=s.rng
 try{
  for(let n=0;n<64;n++){
   const f=stack.at(-1)
   if(!f){s.scene=null;return '离开'+scene.name}
   const p=poolFor(f.pool);if(!p)throw Error('现场候选池已失效')
   let available=f.visits>=limit(stack)?[]:p.members.filter(m=>fits(f,m,false)&&(m.kind==='entry'||any([...stack,remembered(stack,m.ref,m.id)])))
   if(c.p.stationary&&available.length>1)available=available.filter(m=>m.ref!==s.lastEvent)
   if(!available.length){
    if(d.member&&f.visits<limit(stack))return '所选成员当前不可用'
    if(counters&&f.visits<limit(stack))counters.emptyPops++
    records[path(stack)]=f;stack.pop();const up=stack.at(-1)
    if(up&&f.via&&f.visits>(f.enteredAtVisits??0)&&classification(stack)<0){
     up.visits++;up.used[f.via]=(up.used[f.via]??0)+1;up.last[f.via]=s.anchor===2?r.completed:s.fixedCompleted??0
     // A completed legacy stay ends its segment. A temporarily empty child can return.
     if(f.visits>=p.limit)up.exhausted.push(f.via)
    }
    continue
   }
   const m=d.member?available.find(x=>x.id===d.member):choose(available.map(m=>({...m,weight:m.weight*(m.kind==='pool'&&poolFor(m.ref)?.availabilityTarget?Math.min(1,poolFor(m.ref)!.members.filter(child=>fits(remembered(stack,m.ref,m.id),child,false)&&(child.kind==='entry'||any([...stack,remembered(stack,m.ref,m.id),remembered([...stack,remembered(stack,m.ref,m.id)],child.ref,child.id)]))).length/poolFor(m.ref)!.availabilityTarget!):1)})),rand)
   if(!m)return '所选成员当前不可用'
   if(m.kind==='pool'){stack.push(remembered(stack,m.ref,m.id));d={};continue}
   scene.stack=stack;scene.poolRecords=records
   s.action={serial:++r.sequence,id:m.ref,member:m.id,beat:0};return '开始经历'
  }
  throw Error('候选层级过深，已停止本次推进')
 }catch(error){r.rng=seed;s.rng=sessionSeed;throw error}
}

export function complete(r:Roam,serial:number,c:Catalog=roamCatalogFor(r.session?.profile??'')??normalCatalog){
 const s=r.session,a=s?.action,f=s?.scene?.stack.at(-1);if(!s||!a||a.serial!==serial||!f)return false
 f.visits++;f.used[a.member]=(f.used[a.member]??0)+1
 if(s.anchor===2){f.last[a.member]=++r.completed;r.history.push(a.id);if(r.history.length>64)r.history.shift()}else {s.fixedCompleted=(s.fixedCompleted??0)+1;s.lastEvent=a.id}
 const scene=s.scene!,stack=scene.stack,classified=stack.findIndex(f=>(scene.localPools?.find(p=>p.id===f.pool)??c.pools.get(f.pool))?.mode==='classification')
 if(classified>=0){
  const records=scene.poolRecords??={}
  for(let i=stack.length-1;i>=classified;i--){
   const frame=stack[i]
   if(i<stack.length-1){const member=stack[i+1].via!;frame.visits++;frame.used[member]=(frame.used[member]??0)+1;frame.last[member]=s.anchor===2?r.completed:s.fixedCompleted??0}
   records[JSON.stringify(stack.slice(0,i+1).map(f=>[f.pool,f.via??'']))]=structuredClone(frame)
  }
  stack.splice(classified+1)
 }
 s.action=null;return true
}
