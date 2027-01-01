import {actorCards} from './training'
import {resolveCardContext} from './skins'
import {followUpCandidates,followUpSource,type Opportunity} from './roaming-memories'
import {keyTargets} from './roaming-director'
import {startBranch,validBranch,storyProgram} from './roaming-story'
import {localPlan,validLocal} from './roaming-local'
import {episodes} from './roaming-content'
import {bindInteraction,validInteraction,interactionAvailable} from './roaming-challenge'
import {choose,draw,companionLimit,type Roam,type RoamAction} from './roaming'
import {capacity,carried,generate,eligibleEnding,eligibleUse,itemActivity,endItem,type Disposition} from './roaming-belongings'
import {judge,bestHelper,helperBonus,type Check,type CheckPlan,type CheckCard} from './roaming-check'
import {names} from './engine'
export type StudentStats=(line:number,student:number)=>readonly number[]
const fallback=()=>[400,400,400,400,400,400]
export const readStudent:StudentStats=(line,student)=>{
 const raw=typeof localStorage==='undefined'?null:localStorage.getItem('ac.afterclass.attributes.v1.'+line+'.'+student)
 if(!raw)return fallback();const values=JSON.parse(raw);if(!Array.isArray(values)||values.length!==6||values.some(x=>!Number.isSafeInteger(x)||x<0))throw Error('学生当前六维不可读');return values
}
function students(r:Roam){return names.map((_,j)=>j).filter(j=>!r.absent.includes(j))}
export function targets(r:Roam,id:string,knownFollow?:Opportunity|null){
 const episode=episodes[id],kind=episode?.behavior?.kind,s=r.session!,bag=carried(r.items),tags=s.scene?.tags??[],team=s.companions.filter(n=>students(r).includes(n))
 // Schoolgate duty holds 千禾 on the suspended world line unless the festival relieved her.
 const localTeam=kind==='identify'?team.filter(n=>(s.joined[n]?.site?s.joined[n].site!==(s.scene?.siteKey??s.scene?.relation):s.joined[n]?.source!==s.scene?.name)):team
 const people=kind==='meet'?students(r).filter(n=>!team.includes(n)&&(r.cohort===0||r.season||n!==1)&&(tags.includes('人群')||tags.includes('柜台')||tags.includes('高处'))):localTeam
 const keyEvent=kind==='key-door'||kind==='key-return'||kind==='key-clue'
 const items=keyEvent?keyTargets(r,id):kind==='identify'?bag.filter(x=>x.template==='badge'&&!!x.fields['印记']&&x.recognized===undefined&&(x.sourceSite?x.sourceSite!==(s.scene?.siteKey??s.scene?.relation):x.source!==s.scene?.name)):kind==='dispose'?bag.filter(x=>eligibleEnding(x,r.completed,tags)&&possibleDisposition(r,x,team.length>0)):kind==='use-item'?bag.filter(x=>eligibleUse(x,r.completed,tags,s.scene?.amenities)):[]
 const follow=kind==='follow-up'?(knownFollow===undefined?followUpSource(r):knownFollow??undefined):undefined
 const local=episode?.local?localPlan(episode.local,tags):undefined
 const allowed=!!episode&&local?.allowed!==false&&interactionAvailable(r,id)&&(!episode.requiresFact||r.facts.includes(episode.requiresFact))&&(!episode.requiresSeason||r.season)&&
  (episode.behavior?.kind==='follow-up'?follow?.thread===episode.behavior.thread:kind==='acquire'?bag.length<capacity:kind==='meet'||kind==='farewell'?people.length>0:kind==='identify'?items.length>0&&people.length>0:kind==='dispose'||kind==='use-item'||keyEvent?items.length>0:true)
 return {allowed,people,items,follow,local}
}
export function bind(r:Roam,a:RoamAction,prepared?:ReturnType<typeof targets>){
 const kind=episodes[a.id]?.behavior?.kind,t=prepared??targets(r,a.id),one=<T>(list:T[])=>list[Math.floor(draw(r)*list.length)]
 if(!t.allowed)throw Error('当前没有合法目标')
 if(t.local)a.local=t.local.bind(()=>draw(r))
 if(episodes[a.id].story)a.branch=startBranch(Object.fromEntries(Object.entries(a.local??{}).map(([key,value])=>[key,value.id])),storyProgram(episodes[a.id].story!).signature)
 if(kind==='follow-up')a.followFrom=t.follow!.at
 if(kind==='meet'||kind==='farewell'||kind==='identify')a.student=one(t.people)
 if(t.items.length&&kind?.startsWith('key-'))a.item=[...t.items].sort((a,b)=>a.acquired-b.acquired||a.id.localeCompare(b.id))[0].id
 else if(t.items.length)a.item=choose(t.items.map(x=>({id:x.id,weight:x.ending?.weight??1})),()=>draw(r))!.id
 if(kind==='dispose'&&t.people.length)a.student=one(t.people)
 if(!a.branch)bindInteraction(r,a)
}
export function valid(r:Roam,a:RoamAction){
 const kind=episodes[a.id]?.behavior?.kind,t=targets(r,a.id,kind==='follow-up'?followUpCandidates(r).find(m=>m.at===a.followFrom)??null:undefined);return (!episodes[a.id]?.local||validLocal(episodes[a.id].local!,a.local,r.session?.scene?.tags??[]))&&(!a.branch||!!episodes[a.id]?.story&&validBranch(storyProgram(episodes[a.id].story!),a.branch))&&t.allowed&&(kind!=='follow-up'||a.followFrom===t.follow?.at)&&validInteraction(r,a)&&(!['use-item','dispose','identify','key-door','key-return','key-clue'].includes(kind??'')||a.item!==undefined)&&(!['meet','farewell','identify'].includes(kind??'')||a.student!==undefined)&&(a.student===undefined||t.people.includes(a.student))&&(a.item===undefined||t.items.some(x=>x.id===a.item))
}
// Present the same best-per-attribute support that a real check uses.
export function studentAssists(r:Roam,reader:StudentStats=readStudent){
 const team=(r.session?.companions??[]).filter(id=>!r.absent.includes(id)).map(id=>({id,stats:reader(r.cohort,id)}))
 return Array.from({length:6},(_,j)=>bestHelper(team.map(x=>({id:x.id,raw:x.stats[j]}))))
}
// Use the live holdings and the exact card context, never infer a card from an attribute.
function checkCards(r:Roam,a:RoamAction,plan:CheckPlan,actor:number|'teacher',reader:StudentStats):CheckCard[]{
 const stats=actor==='teacher'?r.teacherStats:reader(r.cohort,actor)
 const owned=actorCards(r.cohort,actor,{items:r.items,itemGrants:episodes[a.id]?.interaction?.grants},r.teacherStats,stats)
 return owned.cards.flatMap(card=>{
  if(!plan.cardIds.includes(card.id)||!card.numbers)return []
  const expression=resolveCardContext(card,plan.context,'标准')
  const source=owned.holdings.get(card.id)?.sources[0]
  if(!expression.applicable||!source)return []
  return [{id:card.id,actor,name:expression.name,description:expression.rule?.description??expression.description,grade:card.grade,stat:card.stat,related:card.related,group:card.group,skill:card.skill,rank:card.rank,raw:stats[card.stat],source:{...source}}]
 }).sort((a,b)=>b.rank-a.rank||plan.cardIds.indexOf(a.id)-plan.cardIds.indexOf(b.id))
}
const helpers=(r:Roam)=>r.session!.companions.filter(n=>!r.absent.includes(n))
function requiredCards(r:Roam,a:RoamAction,plan:CheckPlan,reader:StudentStats):CheckCard[]|undefined{
 const teacher=checkCards(r,a,plan,'teacher',reader)
 if(plan.mode==='silver'){
  if(plan.cardIds.length!==1)return
  const card=teacher[0]??helpers(r).flatMap(id=>checkCards(r,a,plan,id,reader)).sort((a,b)=>b.rank-a.rank)[0]
  return card?[card]:undefined
 }
 if(plan.mode==='combo'){
  if(plan.cardIds.length!==2||plan.cardIds[0]===plan.cardIds[1])return
  const first=teacher.find(c=>c.id===plan.cardIds[0])
  const second=helpers(r).flatMap(id=>checkCards(r,a,plan,id,reader)).filter(c=>c.id===plan.cardIds[1]).sort((a,b)=>b.rank-a.rank)[0]
  return first&&second?[first,second]:undefined
 }
}
/** Read-only option eligibility. Uncertain ordinary outcomes are never locked. */
export function checkUnavailable(r:Roam,a:RoamAction,plan:CheckPlan){
 if(!plan.mode)return undefined
 try{
  if(requiredCards(r,a,plan,readStudent))return undefined
  return plan.mode==='silver'?'需要能使用「'+plan.cardIds[0]+'」的同行或老师':'需要老师「'+plan.cardIds[0]+'」＋同行「'+plan.cardIds[1]+'」'
 }catch{return '当前能力或装备资料不可读'}
}
export function roll(r:Roam,a:RoamAction,key:string,dimension:number,difficulty:number,reader:StudentStats=readStudent,plan?:CheckPlan):Check{
 const old=a.checks?.[key];if(old)return old
 const s=r.session!,tools=carried(r.items)
 const env=s.scene!.checkBonus?.includes(dimension)?1:0,tool=(dimension===3||dimension===4)&&tools.some(x=>x.template==='lens')?1:0
 // A fresh event check must name the actual cards/context. Only already-saved results may omit it.
 const declared=Object.values(episodes[a.id]?.checks??{}).find(x=>x.key===key&&x.stat===dimension)
 plan??=declared
 if(!plan)throw Error('检定没有声明适用卡牌')
 const seed=r.rng,sessionSeed=s.rng
 let check:Check
 try{
  if(plan.mode){
   const cards=requiredCards(r,a,plan,reader)
   if(!cards)throw Error(checkUnavailable(r,a,plan)??'指定卡牌已经不可用')
   if(plan.mode==='silver'){
    check={...judge(r.teacherStats,dimension,difficulty,env,tool,[],0),mode:'silver',cards,outcome:'顺利'}
   }else{
    const [first,second]=cards
    if(first.stat!==dimension||second.actor==='teacher')throw Error('组合判定的属性或参与者无效')
    check={...judge(r.teacherStats,dimension,difficulty,env,tool,[{id:second.actor,raw:second.rank*100}],Math.floor(draw(r)*5)-2,true,first.rank),mode:'combo',cards,helper:second.actor,assist:helperBonus(second.rank*100)}
   }
  }else{
   const primary=checkCards(r,a,plan,'teacher',reader).find(card=>card.stat===dimension)
   if(!primary)throw Error('普通判定缺少老师实际可用的卡牌')
   const luck=Math.floor(draw(r)*5)-2
   const solo=judge(r.teacherStats,dimension,difficulty,env,tool,[],luck,false,primary?.rank)
   if(solo.outcome==='顺利')check=solo
   else{
    const support=helpers(r).flatMap(id=>checkCards(r,a,plan!,id,reader)).filter(c=>c.stat===dimension&&c.actor!=='teacher')
    check=judge(r.teacherStats,dimension,difficulty,env,tool,support.map(c=>({id:c.actor as number,raw:c.rank*100})),luck,false,primary?.rank)
    const assistance=support.find(c=>c.actor===check.helper)
    check.cards=[primary,...(assistance?[assistance]:[])]
   }
   check.mode='normal';check.rankComparison=true;check.cards??=[primary]
  }
 }catch(error){r.rng=seed;if(sessionSeed!==undefined)s.rng=sessionSeed;throw error}
 ;(a.checks??={})[key]=check;return check
}
export function prep(r:Roam,a:RoamAction,key?:string){
 if(a.prepared)return
 const behavior=episodes[a.id]?.behavior
 if(behavior?.kind!=='acquire')throw Error('事件未声明物品来源')
 const result=key?a.checks?.[key]?.outcome:undefined
 if(result==='失手')return
 const scene=r.session!.scene!
 a.prepared=generate('walk-'+r.cohort+'-'+a.serial,scene.name,r.completed+1,result==='顺利'?behavior.successItems??behavior.items:behavior.items,()=>draw(r),behavior.origin,{...scene,relation:scene.siteKey??scene.relation})
 const field=behavior.successField;if(result==='顺利'&&field&&a.prepared.template===field.template)a.prepared.fields[field.key]=field.value
}
export function separate(r:Roam,student:number,missing=false){
 if(!Number.isSafeInteger(student)||!names[student])return false
 const s=r.session;if(missing&&!r.absent.includes(student))r.absent.push(student)
 if(!s||!s.companions.includes(student))return false
 s.companions=s.companions.filter(n=>n!==student);delete s.joined[student];addFact(r,'道别:'+student)
 if(s.action?.student===student){s.paused=true;s.note='当事人已经离场，可取消眼前的经历。'}
 return true
}
export function addFact(r:Roam,fact:string){if(!r.facts.includes(fact))r.facts.push(fact)}
// Default handling is based on the actual bound item, companion and place.
export function possibleDisposition(r:Roam,x:import('./roaming-belongings').Belonging,hasRecipient:boolean):Disposition|undefined{
 const s=r.session
 if(!s?.scene)return
 if(x.recognized!==undefined&&s.companions.includes(x.recognized)&&!r.absent.includes(x.recognized))return '归还'
 if(x.template==='ticket')return s.scene.amenities?.includes('drinks')?'使用':undefined
 if(s.scene.amenities?.includes('merchant'))return '出售'
 if(hasRecipient)return '赠送'
}
export function defaultDisposition(r:Roam,a:RoamAction):Disposition{
 const x=r.items.find(x=>x.id===a.item),s=r.session!
 if(!x)throw Error('待处理的物品已经不存在')
 const how=possibleDisposition(r,x,a.student!==undefined&&s.companions.includes(a.student)&&!r.absent.includes(a.student))
 if(!how)throw Error('这里没有适合交接物品的对象')
 return how
}
const episodeHasPrepared=(a:RoamAction)=>!!episodes[a.id]?.story&&!!a.prepared
export function settleEvent(r:Roam,a:RoamAction,choice?:string){
 if(!valid(r,a))throw Error('当事人或物品已变化；原选择未结算。')
 const behavior=episodes[a.id]?.behavior,kind=behavior?.kind,s=r.session!,item=r.items.find(x=>x.id===a.item);let text='',coins=0
 if(kind==='meet')addFact(r,'遇见:'+a.student)
 if(episodeHasPrepared(a)||behavior?.kind==='acquire'){
  if(a.prepared){if(carried(r.items).length>=capacity||r.items.some(x=>x.id===a.prepared!.id))throw Error('行囊已满或物品重复')
  r.items.push(a.prepared);text='带上了「'+a.prepared.name+'」。'}else{if(behavior?.kind!=='acquire'||!behavior.check||a.checks?.[behavior.check]?.outcome!=='失手')throw Error('应领取的物品尚未准备');if(behavior.miss?.fact)addFact(r,behavior.miss.fact);text=behavior.miss?.text??'没有找到可以带走的物品。'}
 }else if(kind==='meet'&&choice==='邀请'){
  const n=a.student!;if(s.companions.length>=companionLimit)throw Error('同行已经满员')
  s.companions.push(n);s.joined[n]={source:s.scene!.name,site:s.scene!.siteKey??s.scene!.relation,at:r.completed+1};text=names[n]+'合上书，和老师走在一起。'
 }else if(kind==='farewell'){separate(r,a.student!);text=names[a.student!]+'朝巷口挥了挥手。'}
 else if(kind==='identify'&&item){item.recognized=a.student;addFact(r,'已认领印记');text=names[a.student!]+'认出了「'+item.name+'」上的'+item.fields['印记']+'。'}
 else if(kind==='use-item'&&item){
  const use=itemActivity(item);if(!use)throw Error('物品没有现场用途')
  item.used=true;if(use.consume){endItem(item,'使用');addFact(r,'物品已交接')}
  text=use.result
 }
 else if(kind==='dispose'&&item){
  const how=defaultDisposition(r,a);if(!['归还','赠送','出售','使用'].includes(how))throw Error('不支持的处理方式')
  if(how==='归还'&&(item.recognized===undefined||!s.companions.includes(item.recognized)))throw Error('熟悉失主的同学不在场')
  if(how==='赠送'&&a.student===undefined)throw Error('没有接收者')
  if(how==='使用'&&item.template!=='ticket')throw Error('物品不可使用')
  coins=endItem(item,how);addFact(r,'物品已交接');if(how==='归还'&&item.template==='badge')addFact(r,'已归还徽章');text=how==='赠送'?'把「'+item.name+'」送给了'+names[a.student!]+'。':how==='归还'?'请'+names[item.recognized!]+'转交「'+item.name+'」给失主。':how==='使用'?'用「'+item.name+'」换了一杯饮料。':'回收摊收下了「'+item.name+'」，社章 +'+coins+'。'
 }else if(kind?.startsWith('key-')&&item?.expectation){
   const expected=item.expectation
   if(kind==='key-clue'){
    if(expected.lastAttempt!==r.completed){expected.lastAttempt=r.completed;expected.attempts++}
    text='记下了钥匙「'+item.name+'」的新线索。'
   }else if(choice==='defer'){expected.deferUntil=r.completed+2;text='先把钥匙收好，下次再问问。'}
   else if(choice==='abandon'){expected.status='abandoned';text='不再追查这把钥匙。'}
   else if(kind==='key-door'&&choice==='open'||kind==='key-return'&&choice==='return'){
    expected.status='done';endItem(item,'归还')
    if(kind==='key-door')addFact(r,'仓库门已打开')
    text='管理员登记并收下了「'+item.name+'」。'
   }else throw Error('钥匙处理尚未确认')
 }else if(behavior?.kind==='checked-reward'){
  const outcome=a.checks?.[behavior.check]?.outcome;if(!outcome)throw Error('判定尚未完成')
  const result=behavior.results[outcome];coins=result.coins??0;text=result.text;if(behavior.fact)addFact(r,behavior.fact+outcome)
 }
 if(a.challenge?.consume.length){
  for(const id of a.challenge.consume)endItem(r.items.find(x=>x.id===id)!,'使用')
  addFact(r,'物品已交接')
 }
 if(item?.holder===null||a.challenge?.consume.length){
  const old=new Set(r.items.filter(x=>x.holder===null).slice(0,-32))
  if(old.size)r.items=r.items.filter(x=>!old.has(x))
 }
 return {text,coins}
}
