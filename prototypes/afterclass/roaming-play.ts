import {recordMemory} from './roaming-memories'
import {type InteractionLine,introLine,interactionPace,playInteraction,settleInteraction} from './roaming-challenge'
import {dialogueMessage as line} from './stories'
import type {World,DialogueLine} from './engine'
import {names} from './engine'
import {traitNames} from './translation'
import {targets,bind,valid,roll,prep,settleEvent,defaultDisposition} from './roaming-events'
import {catalogFor,festivalCatalog,normalCatalog,type Catalog} from './roaming-catalog'
import {complete,enterRoam,selectStep,sceneEnergy,creditGrowth,type Directive,type RoamAction} from './roaming'

import {acquisitions,itemActivity} from './roaming-belongings'
import {episodes,nodePace,type Option} from './roaming-content'
export {episodes,nodePace} from './roaming-content'

export const playbackToken=(w:World)=>{const r=w.roam,s=r.session,a=s?.action;return [r.cohort,r.sequence,r.completed,s?.scene?.serial??0,a?.serial??0,a?.beat??0,a?.nodeTaps??0,a?.challenge?.round??0,a?.challenge?.cursor??0,a?.challenge?.end?1:0].join('.')}
export function choices(w:World):Option[]{
 const r=w.roam,s=r.session,a=s?.action,e=a&&episodes[a.id];if(!a||!e||a.beat<e.lines.length||a.challenge&&!a.challenge.end||!valid(r,a))return []
 return a.id==='greet'&&s!.companions.length>=2?(e.options??[]).filter(o=>o.value!=='邀请'):e.options??[]
}
export function roamProgress(w:World){
 const a=w.roam.session?.action,e=a&&episodes[a.id];if(!a||!e)return null
 const node=Math.max(0,Math.min(e.lines.length-1,a.beat-1)),pace=nodePace(a.id,node)
 const current=a.challenge&&a.beat===e.lines.length?{...pace,...interactionPace(a)}:pace
 return {...current,done:Math.min(current.total,a.nodeTaps??0)}
}
export function playerChoices(w:World){
 const a=w.roam.session?.action,p=roamProgress(w),opts=choices(w)
 // Before this revision, completed text could already have visible choices.
 if(!a||!p||!opts.length)return []
 return a.nodeTaps===undefined||p.done>=p.total?opts:[]
}
const append=(w:World,row:DialogueLine,kind?:string,stat?:number,interaction?:InteractionLine)=>{
 const m=line(row);w.messages.push({...m,interaction,kind:kind??(row[0]<0?'roamNarration':m.kind),...(stat!==undefined?{roamStat:stat}:{}),roamLine:++w.roam.lines});let count=0
 for(let i=w.messages.length-1;i>=0;i--){if(w.messages[i].roamLine!==undefined&&++count>80){w.messages.splice(i,1);if(w.anchor>=i)w.anchor=Math.max(0,w.anchor-1);break}}
}
export function profileRequest(w:World,id:string,season=w.roam.season){
 const r=w.roam,s=r.session;if(id===festivalCatalog.p.id&&!season||!catalogFor(id))return false
 r.season=season;r.preferred=id;r.requested=id;if(!s)return true
 if(!s.action||s.profile===festivalCatalog.p.id&&!season){s.action=null;s.scene=null;s.node=null;s.profile=id;r.requested=undefined}
 return true
}
export function setPlayback(w:World,cmd:'start'|'end'){
 if(w.area!==2)return false
 if(cmd==='end'){w.roam.session=null;w.roam.optIn=false;return true}
 const s=enterRoam(w.roam,w.roam.requested??w.roam.preferred??(w.roam.season?festivalCatalog.p.id:normalCatalog.p.id));w.roam.optIn=true;s.auto=false;s.paused=false;s.blocked=false;w.mode='chat';return true
}
export function playback(w:World,token:string,option?:number,opts:{manual?:boolean,directive?:Directive,checkCommit?:(a:RoamAction)=>void,catalog?:Catalog}={}){
 const r=w.roam,s=r.session;if(w.area!==2||!s||token!==playbackToken(w)||w.contacts||!opts.manual&&s.paused)return false
 const cat=opts.catalog??catalogFor(s.profile);if(!cat||s.profile!==cat.p.id){s.note='找不到原来的散步配置；现场已保留。';s.paused=true;s.blocked=true;return false}
 if(s.profile===festivalCatalog.p.id&&!r.season){profileRequest(w,normalCatalog.p.id,false);return true}
 if(!s.action){
  if(option!==undefined)return false
  if(r.requested&&r.requested!==s.profile){profileRequest(w,r.requested);return true}
  const seed=r.rng,sequence=r.sequence;let result:string;try{result=selectStep(r,cat,opts.directive,id=>targets(r,id).allowed)}catch(error){r.rng=seed;s.paused=true;s.blocked=true;s.note=String(error);return false} s.note=result;s.blocked=false;s.paused=false
  if(!s.action&&!result.startsWith('到达')&&!result.startsWith('离开')&&!result.startsWith('指定候选池')){r.rng=seed;s.paused=true;s.blocked=true}
  const selected=w.roam.session?.action
  if(selected){
   try{bind(r,selected)}catch(error){
    r.rng=seed;s.action=null;r.sequence=sequence;s.paused=true;s.blocked=true;s.note=String(error);return false
   }
  }
  if(result.startsWith('到达'))append(w,[-1,result.slice(2)],'roamScene')
  if(result.startsWith('离开'))append(w,[-1,result.includes('精力耗尽')?'在这里停留得够久了，沿着小路继续前行。':'沿着小路继续前行。'],'roamTravel')
  if(!s.action&&!s.scene&&!result.startsWith('离开')){s.paused=true}
  return true
 }
 const a=s.action,e=episodes[a.id];if(!e){s.note='经历未找到，原现场未变。';s.paused=true;s.blocked=true;return false}
 if(!valid(r,a)){s.paused=true;s.note='当事人或物品已变化，可取消本次经历。';return false}
 if(a.beat<e.lines.length){if(option!==undefined)return false
  const row:[...DialogueLine]=[...e.lines[a.beat]]
  if(a.challenge)row[1]=row[1].replaceAll('{目标}',a.challenge.bound.name)
  if(a.notFound)row[1]='附近没有找到可以互动的对象。'
  if(a.id==='greet'&&a.beat===1){row[0]=a.student!;row[1]=s.companions.length>=2?'老师！原来大家都在散步呀！':'老师！您今天也散步吗？'}
  if(a.id==='identify'&&a.beat===1){row[0]=a.student!;row[1]='老师，这个'+r.items.find(x=>x.id===a.item)?.fields['印记']+'，我好像见过。'}
  if(a.id==='farewell'&&a.beat===1){row[0]=a.student!;row[1]='我得从这条路回去了。明天见，老师！';row[2]='bow'}
  if(a.id==='finish')row[1]='老师取出了「'+r.items.find(x=>x.id===a.item)?.name+'」。'
  if(a.id==='itemUse'){const x=r.items.find(x=>x.id===a.item)!,use=itemActivity(x)!;row[1]=a.beat===0?use.opening+' 行囊里的「'+x.name+'」正好用得上。':use.action}
  let detail=''
  try{
   if(a.id==='find'&&a.beat===1){const check=roll(r,a,'look',3,2);r.lastCheck=check;detail=traitNames[check.dimension]+' · '+check.outcome;prep(r,a,'look')}
   if(a.id==='repair'){const key=a.beat===0?'inspect':'repair',check=roll(r,a,key,a.beat===0?3:4,a.beat===0?3:a.checks?.inspect?.outcome==='顺利'?3:5);r.lastCheck=check;detail=traitNames[check.dimension]+' · '+check.outcome;if(a.beat===1&&a.checks?.inspect?.outcome!=='顺利')row[1]='先把接头重新固定一下，看看能不能亮起来。'}
   if(a.id==='snack'||acquisitions[a.id]&&a.beat===e.lines.length-1)prep(r,a,'counter')
  }catch(e){s.note=String(e);s.paused=true;s.blocked=true;return false}
  append(w,row,undefined,undefined,a.challenge&&a.beat===0?introLine(a.challenge):undefined);if(detail){const h=r.lastCheck?.helper;if(h!==null&&h!==undefined)append(w,[h,'老师，我也来帮忙！','joy']);append(w,[-1,detail],'roamCheck')}a.beat++;s.blocked=false;s.paused=false;return true
 }
 if(a.challenge&&!a.challenge.end){
  if(option!==undefined)return false
  try{
   const {row,line}=playInteraction(r,a)
   append(w,row,'roamAction',undefined,line)
   a.nodeTaps=0;s.paused=false;s.blocked=false;return true}
  catch(error){s.paused=true;s.blocked=true;s.note=String(error);return false}
 }
 const options=choices(w),pick=option===undefined?undefined:options[option];if(options.length&&!pick||!options.length&&option!==undefined)return false
 const next=structuredClone(r);let outcome,echo,reply;let gain=0;let growth=pick?.growth??e.growth
 let chosenCheck:ReturnType<typeof roll>|undefined
 try{
  if(a.challenge)growth=settleInteraction(next,next.session!.action!)??growth
  if(pick?.check){
   chosenCheck=roll(next,next.session!.action!,'choice',pick.check.stat,pick.check.difficulty)
   next.lastCheck=chosenCheck
  }
  if(a.id==='finish'){const how=defaultDisposition(next,next.session!.action!);growth=how==='使用'?[0,3]:how==='出售'?[5,1]:[5,3]}
  if(a.id==='itemUse'){const item=next.items.find(x=>x.id===a.item);if(item)growth=itemActivity(item)?.growth}
  outcome=settleEvent(next,next.session!.action!,pick?.value)
  if(a.notFound)growth=undefined
  if(growth){
   const [stat,amount]=growth,check=chosenCheck??Object.values(a.checks??{}).at(-1)
   gain=creditGrowth(next,stat,check?.outcome==='失手'?1:check?.outcome==='勉强'?Math.min(2,amount):amount)
  }
  opts.checkCommit?.(a);if(!complete(next,a.serial))return false
  if(chosenCheck&&pick?.check)reply=pick.check.result[chosenCheck.outcome==='顺利'?2:chosenCheck.outcome==='勉强'?1:0]
  else if(a.id==='carry'&&pick)reply='搬运车顺利进了门，店员终于能腾出手。'
  else if(a.id==='directions'&&pick)reply='访客跟着老师走到路口，挥手道谢。'
  echo=recordMemory(next,a,outcome.text,reply??pick?.say)
 }catch(error){s.note=error instanceof Error?error.message:'这次经历尚未提交';s.paused=true;s.blocked=true;return false}
 next.session!.blocked=false;next.session!.paused=false;w.roam=next;w.coins+=outcome.coins
 if(pick)append(w,[3,pick.say])
 if(chosenCheck&&pick?.check){
  if(chosenCheck.helper!==null)append(w,[chosenCheck.helper,'老师，让我来搭把手。','joy'])
  append(w,[-1,traitNames[chosenCheck.dimension]+' · '+chosenCheck.outcome],'roamCheck')
 }
 if(reply)append(w,[-1,reply])
 if(a.id==='greet'&&a.student!==undefined)append(w,[a.student,pick?.value==='邀请'?'好呀！那我就跟着老师啦。':'那就不打扰啦，老师路上小心！',pick?.value==='邀请'?'joy':'bow'])
 if(outcome.text)append(w,[-1,outcome.text],a.id==='greet'||a.id==='farewell'?'roamTeam':r.items.filter(x=>x.holder==='老师').length!==next.items.filter(x=>x.holder==='老师').length?'find':undefined)
 if(growth&&gain>0)append(w,[-1,traitNames[growth[0]]+' +'+gain],'roamReward',growth[0])
 if(echo)append(w,[-1,echo])
 if(a.challenge?.units['p:teacher'].hp===0||sceneEnergy(next.session!.scene!).left===0)leaveExhausted(w)
 return true
}

function leaveExhausted(w:World){
 const s=w.roam.session!
 if(!s.scene||s.action)return
 s.scene=null
 s.note='精力耗尽，已离开当前场所。'
 append(w,[-1,'忙完手里的事，离开这里，沿着小路继续前行。'],'roamTravel')
}

/** Each story beat introduces a separate Click input. A choice is another
 * input node; the default Click and explicit choice share settlement.
 * Text is published upon entering a beat, then its meter fills before moving on. */
export function advanceRoamClick(w:World,token:string,option?:number){
 const before=w.roam.session?.scene
 const changed=advanceNode(w,token,option)
 const now=w.roam.session?.scene
 // The final Click can itself exhaust the visit. Never discard an in-flight event.
 if(changed&&!w.roam.session?.blocked&&before&&now?.serial===before.serial){
  now.energy=Math.max(0,sceneEnergy(before).left-1)
  if(!now.energy&&!w.roam.session?.action)leaveExhausted(w)
 }
 return changed
}
function advanceNode(w:World,token:string,option?:number){
 if(token!==playbackToken(w)||w.area!==2||w.contacts||!w.roam.session)return false
 const ready=playerChoices(w)
 if(ready.length)return playback(w,token,option??0,{manual:true})
 if(option!==undefined)return false
 if(!w.roam.session.action){
  const lines=w.roam.lines
  for(let i=0;i<8&&!w.roam.session?.action;i++){
   if(!playback(w,playbackToken(w),undefined,{manual:true}))return false
   if(w.roam.lines!==lines||w.roam.session?.blocked)return true
  }
 }
 const a=w.roam.session?.action,e=a&&episodes[a.id]
 if(!a||!e||!valid(w.roam,a))return false
 // Enter the first body node before asking the player to perform its action.
 if(a.beat===0){
  if(!playback(w,playbackToken(w),undefined,{manual:true}))return false
  a.nodeTaps=0;return true
 }
 const p=roamProgress(w)!,tap=Math.min(p.done+1,p.total)
 if(tap<p.total){a.nodeTaps=tap;return true}
 if(a.beat===e.lines.length&&choices(w).length){
  a.nodeTaps=p.total;return true
 }
 if(!playback(w,playbackToken(w),undefined,{manual:true}))return false
 // Next node owns a fresh count; completed episodes have no active input.
 if(w.roam.session?.action===a)a.nodeTaps=0
 return true
}
