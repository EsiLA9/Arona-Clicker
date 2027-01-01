import {bindInteraction,validInteraction} from './roaming-challenge'
import {choose,draw,companionLimit,type Roam,type RoamAction} from './roaming'
import {capacity,carried,generate,eligibleEnding,eligibleUse,itemActivity,acquisitions,endItem,type Disposition} from './roaming-belongings'
import {judge,bestHelper,type Check} from './roaming-check'
import {names} from './engine'
export type StudentStats=(line:number,student:number)=>readonly number[]
const fallback=()=>[400,400,400,400,400,400]
export const readStudent:StudentStats=(line,student)=>{
 const raw=typeof localStorage==='undefined'?null:localStorage.getItem('ac.afterclass.attributes.v1.'+line+'.'+student)
 if(!raw)return fallback();const values=JSON.parse(raw);if(!Array.isArray(values)||values.length!==6||values.some(x=>!Number.isSafeInteger(x)||x<0))throw Error('学生当前六维不可读');return values
}
function students(r:Roam){return names.map((_,j)=>j).filter(j=>!r.absent.includes(j))}
export function targets(r:Roam,id:string){
 const s=r.session!,bag=carried(r.items),tags=s.scene?.tags??[],team=s.companions.filter(n=>students(r).includes(n))
 // Schoolgate duty holds 千禾 on the suspended world line unless the festival relieved her.
 const localTeam=id==='identify'?team.filter(n=>s.joined[n]?.source!==s.scene?.name):team
 const people=id==='greet'?students(r).filter(n=>!team.includes(n)&&(r.cohort===0||r.season||n!==1)&&(tags.includes('人群')||tags.includes('柜台')||tags.includes('高处'))):localTeam
 const items=id==='identify'?bag.filter(x=>x.template==='badge'&&!!x.fields['印记']&&x.recognized===undefined&&x.source!==s.scene?.name):id==='finish'?bag.filter(x=>eligibleEnding(x,r.completed,tags)):id==='itemUse'?bag.filter(x=>eligibleUse(x,r.completed,tags)):[]
 const allowed=id==='find'||id==='snack'||acquisitions[id]?bag.length<capacity:id==='greet'?people.length>0:id==='farewell'?people.length>0:id==='identify'?items.length>0&&people.length>0:id==='finish'||id==='itemUse'?items.length>0:id==='returnLetter'?r.facts.includes('已归还徽章'):id==='letter'?r.facts.includes('物品已交接'):id==='lantern'?r.season:true
 return {allowed,people,items}
}
export function bind(r:Roam,a:RoamAction){
 const t=targets(r,a.id),one=<T>(list:T[])=>list[Math.floor(draw(r)*list.length)]
 if(!t.allowed)throw Error('当前没有合法目标')
 if(['greet','farewell','identify'].includes(a.id))a.student=one(t.people)
 if(t.items.length)a.item=choose(t.items.map(x=>({id:x.id,weight:x.ending?.weight??1})),()=>draw(r))!.id
 if(a.id==='finish'&&t.people.length)a.student=one(t.people)
 bindInteraction(r,a)
}
export function valid(r:Roam,a:RoamAction){
 const t=targets(r,a.id);return t.allowed&&validInteraction(r,a)&&(a.id!=='itemUse'||a.item!==undefined)&&(a.student===undefined||t.people.includes(a.student))&&(a.item===undefined||t.items.some(x=>x.id===a.item))
}
// Present the same best-per-attribute support that a real check uses.
export function studentAssists(r:Roam,reader:StudentStats=readStudent){
 const team=(r.session?.companions??[]).filter(id=>!r.absent.includes(id)).map(id=>({id,stats:reader(r.cohort,id)}))
 return Array.from({length:6},(_,j)=>bestHelper(team.map(x=>({id:x.id,raw:x.stats[j]}))))
}
export function roll(r:Roam,a:RoamAction,key:string,dimension:number,difficulty:number,reader:StudentStats=readStudent):Check{
 const old=a.checks?.[key];if(old)return old
 const s=r.session!,tags=s.scene!.tags,tools=carried(r.items)
 const env=tags.includes('办公')&&dimension===3||tags.includes('设备')&&dimension===4?1:0,tool=tools.some(x=>x.template==='lens')?1:0
 const helpers=s.companions.filter(n=>!r.absent.includes(n)).map(id=>({id,raw:reader(r.cohort,id)[dimension]}))
 const check=judge(r.teacherStats,dimension,difficulty,env,tool,helpers,Math.floor(draw(r)*5)-2)
 ;(a.checks??={})[key]=check;return check
}
export function prep(r:Roam,a:RoamAction,key:string){
 if(a.prepared)return;const result=a.checks?.[key]?.outcome;if(a.id==='find'&&result==='失手')return
 a.prepared=generate('walk-'+r.cohort+'-'+a.serial,r.session!.scene!.name,r.completed+1,acquisitions[a.id]??(a.id==='snack'?['ticket']:result==='顺利'?['badge','badge','lens']:['badge']),()=>draw(r),a.id==='snack'||acquisitions[a.id]?'领取':'拾取');if(result==='顺利'&&a.prepared.template==='badge')a.prepared.fields['背面刻字']='放课值日组'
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
export function defaultDisposition(r:Roam,a:RoamAction):Disposition{
 const x=r.items.find(x=>x.id===a.item),s=r.session!
 if(!x)throw Error('待处理的物品已经不存在')
 if(x.recognized!==undefined&&s.companions.includes(x.recognized)&&!r.absent.includes(x.recognized))return '归还'
 if(x.template==='ticket')return '使用'
 if(s.scene?.tags.includes('柜台'))return '出售'
 if(a.student!==undefined&&s.companions.includes(a.student))return '赠送'
 return '出售'
}
export function settleEvent(r:Roam,a:RoamAction,choice?:string){
 if(!valid(r,a))throw Error('当事人或物品已变化；原选择未结算。')
 const s=r.session!,item=r.items.find(x=>x.id===a.item);let text='',coins=0
 if(a.id==='greet')addFact(r,'遇见:'+a.student)
 if(a.id==='find'||a.id==='snack'||acquisitions[a.id]){
  if(a.prepared){if(carried(r.items).length>=capacity||r.items.some(x=>x.id===a.prepared!.id))throw Error('行囊已满或物品重复')
  r.items.push(a.prepared);text='带上了「'+a.prepared.name+'」。'}else{if(a.id!=='find'||a.checks?.look?.outcome!=='失手')throw Error('应领取的物品尚未准备');addFact(r,'柜底反光线索');text='摸到的只是窗框的反光。老师记下位置，改天再找。'}
 }else if(a.id==='greet'&&choice==='邀请'){
  const n=a.student!;if(s.companions.length>=companionLimit)throw Error('同行已经满员')
  s.companions.push(n);s.joined[n]={source:s.scene!.name,at:r.completed+1};text=names[n]+'合上书，和老师走在一起。'
 }else if(a.id==='farewell'){separate(r,a.student!);text=names[a.student!]+'朝巷口挥了挥手。'}
 else if(a.id==='identify'&&item){item.recognized=a.student;addFact(r,'已认领印记');text=names[a.student!]+'认出了「'+item.name+'」上的'+item.fields['印记']+'。'}
 else if(a.id==='itemUse'&&item){
  const use=itemActivity(item);if(!use)throw Error('物品没有现场用途')
  item.used=true;if(use.consume){endItem(item,'使用');addFact(r,'物品已交接')}
  text=use.result
 }
 else if(a.id==='finish'&&item){
  const how=defaultDisposition(r,a);if(!['归还','赠送','出售','使用'].includes(how))throw Error('不支持的处理方式')
  if(how==='归还'&&(item.recognized===undefined||!s.companions.includes(item.recognized)))throw Error('熟悉失主的同学不在场')
  if(how==='赠送'&&a.student===undefined)throw Error('没有接收者')
  if(how==='使用'&&item.template!=='ticket')throw Error('物品不可使用')
  coins=endItem(item,how);addFact(r,'物品已交接');if(how==='归还'&&item.template==='badge')addFact(r,'已归还徽章');text=how==='赠送'?'把「'+item.name+'」送给了'+names[a.student!]+'。':how==='归还'?'请'+names[item.recognized!]+'转交「'+item.name+'」给失主。':how==='使用'?'用「'+item.name+'」换了一杯饮料。':'回收摊收下了「'+item.name+'」，社章 +'+coins+'。'
 }else if(a.id==='repair'){const result=a.checks?.repair?.outcome;if(result==='顺利'){coins=1;text='门廊的灯亮起来了。管理员留下了一枚谢礼社章。'}else text=result==='勉强'?'灯闪了两下，终于稳住了。':'没有修好。老师挂好告示，记下明天再来。';addFact(r,'检修:'+result)}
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
