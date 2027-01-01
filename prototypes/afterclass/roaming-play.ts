import {branchNext,currentBranch,selectBranch,storyProgram} from './roaming-story'
import {localText} from './roaming-local'
import type {Check,CheckCardLine,CheckOpponent} from './roaming-check'
import {reply as chooseReply} from './roaming-replies'
import {cue,type Cue,type Receipt} from './roaming-pace'
import {boundary,accountDirector} from './roaming-director'
import {recordMemory} from './roaming-memories'
import {bindInteraction,type InteractionLine,introLine,prepareInteraction,interactionPace,playInteraction,settleInteraction} from './roaming-challenge'
import {dialogueMessage as line,active} from './stories'
import type {World,DialogueLine,ChoiceReceipt} from './engine'
import {names} from './engine'
import {traitNames} from './translation'
import {targets,bind,valid,roll,checkUnavailable,prep,settleEvent,defaultDisposition} from './roaming-events'
import {catalogFor,spotSizes,festivalCatalog,normalCatalog,type Catalog} from './roaming-catalog'
import {complete,companionLimit,enterRoam,draw,selectStep,sceneEnergy,creditGrowthFeedback,growthClicksPerUnit,type GrowthFeedback,type Directive,type RoamAction} from './roaming'

import {capacity,carried,generate,itemActivity} from './roaming-belongings'
import {episodes,nodePace,type Option} from './roaming-content'
export {episodes,nodePace} from './roaming-content'

export const playbackToken=(w:World)=>{const r=w.roam,s=r.session,a=s?.action;return [r.cohort,s?.inputSeq??0,s?.cue?.phase??'',s?.cue?.done??0,r.sequence,r.completed,s?.scene?.serial??0,a?.serial??0,a?.beat??0,a?.voice?.tail?.length??0,a?.nodeTaps??0,a?.challenge?.round??0,a?.challenge?.cursor??0,a?.challenge?.end?1:0].join('.')}
type ChoiceOffer=Option & {disabledReason?:string}
/** Reveal the authored options only at their actual choice stage; availability is separate. */
function choiceOffers(w:World):ChoiceOffer[]{
 const r=w.roam,s=r.session,a=s?.action,e=a&&episodes[a.id];if(a?.branch&&e?.story){const n=currentBranch(storyProgram(e.story),a.branch);return n?.kind==='choice'&&valid(r,a)?n.options.map(o=>({label:localText(o.label,a.local),say:localText(o.say,a.local),value:o.id})):[]}if(!a||!e||a.voice?.tail?.length||a.beat<e.lines.length||a.challenge&&!a.challenge.end||!valid(r,a))return []
 return (e.options??[]).map(o=>{
  const reason=e.behavior?.kind==='meet'&&o.value==='邀请'&&s!.companions.length>=companionLimit?'同行学生已满员（'+companionLimit+' / '+companionLimit+'）':o.check?checkUnavailable(r,a,o.check):undefined
  return reason?{...o,disabledReason:reason}:o
 })
}
export function choices(w:World):Option[]{
 return choiceOffers(w).filter(o=>!o.disabledReason)
}
export function roamProgress(w:World){
 const s=w.roam.session,a=s?.action,e=a&&episodes[a.id]
 if(s?.cue){
  const node=Math.max(0,(a?.beat??1)-1)
  return {...nodePace(a&&e?a.id:'clock',node),...s.cue,node}
 }
 if(!a||!e)return null
 const node=Math.max(0,Math.min(e.lines.length-1,a.beat-1)),pace=nodePace(a.id,node)
 const current=a.challenge&&a.beat===e.lines.length?{...pace,...interactionPace(a)}:pace
 return {...current,done:Math.min(current.total,a.nodeTaps??0)}
}
export function playerChoices(w:World){
 const a=w.roam.session?.action,p=roamProgress(w),opts=choiceOffers(w)
 // Before this revision, completed text could already have visible choices.
 if(!a||!p||!opts.length)return []
 if(w.roam.session?.cue)return w.roam.session.cue.phase==='choice'?opts:[]
 return a.nodeTaps===undefined||p.done>=p.total?opts:[]
}
const append=(w:World,row:DialogueLine,kind?:string,stat?:number,interaction?:InteractionLine,growth?:GrowthFeedback,choiceReceipt?:ChoiceReceipt,checkCard?:CheckCardLine,check?:Check,checkOpponent?:CheckOpponent)=>{
 if(w.roam.session?.anchor!==2){
  const m=line(row);w.messages.push({...m,kind:'passive',...(choiceReceipt?{choiceReceipt}:{})})
  let count=0;for(let i=w.messages.length-1;i>=0;i--)if(w.messages[i].kind==='passive'&&++count>90){w.messages.splice(i,1);break}
  w.anchor=-1;w.unread=0;return
 }
 const m=line(row),challenge=w.roam.session?.action?.challenge
 const encounterSide=interaction?.kind!=='action'&&challenge&&m.who>=0?(m.who===challenge.bound.student?'enemy':m.who===3||challenge.units['p:'+m.who]?'team':undefined):undefined
 w.messages.push({...m,interaction,...(checkCard?{checkCard}:{}),...(checkOpponent?{checkOpponent}:{}),...(check?{check}:{}),...(encounterSide?{encounterSide}:{}),...(choiceReceipt?{choiceReceipt}:{}),kind:kind??(row[0]<0?'roamNarration':m.kind),...(stat!==undefined?{roamStat:stat}:{}),...(growth?{roamGrowth:growth}:{}),roamLine:++w.roam.lines});let count=0
 for(let i=w.messages.length-1;i>=0;i--){if(w.messages[i].roamLine!==undefined&&++count>80){w.messages.splice(i,1);if(w.anchor>=i)w.anchor=Math.max(0,w.anchor-1);break}}
}
function checkRows(c:Check,a:RoamAction):Receipt[]{
 const opponent:CheckOpponent={name:eventTitle(a),dimension:c.dimension,difficulty:c.difficulty,mode:c.mode??'normal',group:c.cards?.[0]?.group??'观察',...(c.rankComparison?{rankComparison:true as const}:{}),...(c.mode==='silver'||c.mode==='combo'?{required:c.cards?.map(card=>card.name)}:{})}
 const condition:Receipt={row:[-1,opponent.mode==='silver'?'需要指定能力才能解决。':opponent.mode==='combo'?'需要两张卡牌协作，难度 '+c.difficulty+'。':traitNames[c.dimension]+'检定 · 难度 '+c.difficulty],kind:'roamCheckOpponent',phase:'check',checkOpponent:opponent}
 const cards:Receipt[]=(c.cards??[]).map((card,i)=>{
  const effect=c.mode==='silver'?'特殊解法':i?'协助 +'+c.assist:'检定 '+card.grade
  return {row:[card.actor==='teacher'?3:card.actor,(i?'老师，我来搭把手。':'')+card.description],kind:'roamCheckAction',phase:'check',checkCard:{...card,source:{...card.source},effect}}
 })
 return [condition,...cards,{row:[-1,c.mode==='silver'?'银弹 · 特殊解法':(c.mode==='combo'?'组合 · ':'')+traitNames[c.dimension]+' · '+c.outcome],kind:'roamCheck',phase:'check',check:structuredClone(c)}]
}
function appendReceipt(w:World,r:Receipt){append(w,r.row,r.kind,r.stat,undefined,r.growth,r.choiceReceipt,r.checkCard,r.check,r.checkOpponent)}
export function profileRequest(w:World,id:string,season=w.roam.season){
 const r=w.roam,s=r.session;if(id===festivalCatalog.p.id&&!season||!catalogFor(id)||catalogFor(id)!.p.stationary)return false
 r.season=season;r.preferred=id;r.requested=id;if(!s||s.anchor!==2)return true
 // A committed receipt is presentation-only but belongs to the old visit. Finish it before changing profile.
 const expires=s.profile===festivalCatalog.p.id&&!season
 if(!s.action&&!s.cue||expires&&s.action){
  if(expires&&s.action)append(w,[-1,'灯市已经收摊，这段尚未完成的经历先告一段落。'],'roamResult')
  s.cue=undefined;s.receipts=undefined;s.leaving=false;s.action=null;s.scene=null;s.node=null;s.lastSite=undefined;s.profile=id;r.requested=undefined
 }
 return true
}
export function setPlayback(w:World,cmd:'start'|'end'){
 if(w.area!==2)return false
 if(cmd==='end'){w.roam.session=null;w.roam.optIn=false;return true}
 const s=enterRoam(w.roam,w.roam.requested??w.roam.preferred??(w.roam.season?festivalCatalog.p.id:normalCatalog.p.id));w.roam.optIn=true;s.auto=false;s.paused=false;s.blocked=false;w.mode='chat';return true
}
export function playback(w:World,token:string,option?:number,opts:{player?:boolean,manual?:boolean,directive?:Directive,checkCommit?:(a:RoamAction)=>void,catalog?:Catalog}={}){
 const r=w.roam,s=r.session;if(!s||s.anchor!==w.area||token!==playbackToken(w)||w.contacts||active(w)||w.mode!=='chat'||!opts.manual&&s.paused)return false
 const cat=opts.catalog??catalogFor(s.profile);if(!cat||s.profile!==cat.p.id){s.note='找不到原来的散步配置；现场已保留。';s.paused=true;s.blocked=true;return false}
 if(s.profile===festivalCatalog.p.id&&!r.season){
  profileRequest(w,normalCatalog.p.id,false);return true
 }
 if(!s.action){
  if(option!==undefined)return false
  if(s.anchor===2&&r.requested&&r.requested!==s.profile){profileRequest(w,r.requested);return true}
  const plan=boundary(r,opts.directive?.member,cat),directive=plan.force&&!opts.directive?{member:plan.force}:opts.directive
   const seed=r.rng,sequence=r.sequence,sessionSeed=s.rng,scene=structuredClone(s.scene),node=s.node,lastSite=s.lastSite
   const rollback=()=>{r.rng=seed;r.sequence=sequence;s.rng=sessionSeed;s.scene=structuredClone(scene);s.node=node;s.lastSite=lastSite;s.action=null}
   const seen=new Map<string,ReturnType<typeof targets>>()
   let naturalTrial=false
   const candidate=(id:string)=>{let t=seen.get(id);if(!t){t=targets(r,id,naturalTrial?plan.naturalSource:plan.source);if(!naturalTrial&&plan.item&&id===plan.force){t.items=t.items.filter(x=>x.id===plan.item);t.allowed&&=t.items.length>0}seen.set(id,t)}return t}
   const pick=(d:Directive|undefined,extra:typeof plan.extra)=>selectStep(r,cat,d,id=>candidate(id).allowed,undefined,extra)
   let result:string,paid=plan.paid
   try{
    // A natural continuation can win its existing free lottery before any paid arrangement.
    if(plan.paid&&plan.natural&&!opts.directive){
     naturalTrial=true;result=pick(undefined,plan.natural)
     if((s.action as RoamAction|null)?.id===plan.natural.ref)paid=false
     else{rollback();naturalTrial=false;seen.clear();result=pick(directive,plan.extra)}
    }else result=pick(directive,plan.extra)
   }catch(error){rollback();s.paused=true;s.blocked=true;s.note=String(error);return false} s.note=result;s.blocked=false;s.paused=false
  if(!s.action&&!result.startsWith('到达')&&!result.startsWith('离开')&&!result.startsWith('指定候选池')){rollback();s.paused=true;s.blocked=true}
  const selected=w.roam.session?.action
  if(selected){
   try{bind(r,selected,candidate(selected.id));if(paid&&selected.id===plan.force){selected.directed=true;r.director=plan.state}if(plan.reason&&r.director)r.director.reason=paid===false?'自然回访 · '+selected.id:plan.reason}catch(error){
    rollback();s.paused=true;s.blocked=true;s.note=String(error);return false
   }
  }
  if(!cat.p.stationary&&result.startsWith('到达'))append(w,[-1,result.slice(2)+(s.scene?.size?' · '+spotSizes[s.scene.size].label:'')],'roamScene')
  if(!cat.p.stationary&&result.startsWith('离开'))append(w,[-1,result.includes('精力耗尽')?'在这里停留得够久了，沿着小路继续前行。':'沿着小路继续前行。'],'roamTravel')
  if(!s.action&&!s.scene&&!result.startsWith('离开')){s.paused=true}
  return true
 }
 const a=s.action,e=episodes[a.id];if(!e){s.note='经历未找到，原现场未变。';s.paused=true;s.blocked=true;return false}
 if(a.branch&&!a.branch.done&&!opts.player)return advanceRoamClick(w,token,option,opts.checkCommit)
 if(!valid(r,a)){s.paused=true;s.note='当事人或物品已变化，可取消本次经历。';return false}
 if(a.voice?.tail?.length){
  if(option!==undefined)return false
  const next=a.voice.tail.shift()!
  if(next[0]>=0&&next[0]!==3&&!s.companions.includes(next[0])){a.voice.tail=[];return true}
  append(w,next)
  a.voice.last=next[1]
  return true
 }
 if(a.beat<e.lines.length){if(option!==undefined)return false
  const row:[...DialogueLine]=[...e.lines[a.beat]]
  row[1]=localText(row[1],a.local)
  if(a.challenge)row[1]=row[1].replaceAll('{目标}',a.challenge.bound.name)
  if(a.notFound)row[1]='附近没有找到可以互动的对象。'
  if(e.behavior?.kind==='meet'&&a.beat===1){row[0]=a.student!;if(s.companions.length>=companionLimit&&e.behavior.fullText)row[1]=e.behavior.fullText}
  if(e.behavior?.kind==='identify'&&a.beat===1){row[0]=a.student!;row[1]=row[1].replaceAll('{印记}',r.items.find(x=>x.id===a.item)?.fields['印记']??'')}
  if(e.behavior?.kind==='farewell'&&a.beat===1){row[0]=a.student!;}
  if(e.behavior?.kind==='dispose'||e.behavior?.kind.startsWith('key-'))row[1]=row[1].replaceAll('{物品}',r.items.find(x=>x.id===a.item)?.name??'')
  if(e.behavior?.kind==='use-item'){const x=r.items.find(x=>x.id===a.item)!,use=itemActivity(x)!;row[1]=a.beat===0?use.opening+' 行囊里的「'+x.name+'」正好用得上。':use.action}
  let checked:Check|undefined
  try{
   const spec=e.checks?.[a.beat]
   if(spec){
    const alternate=spec.unless&&a.checks?.[spec.unless.check]?.outcome!=='顺利'?spec.unless:undefined
    const check=roll(r,a,spec.key,spec.stat,alternate?.difficulty??spec.difficulty,undefined,spec);r.lastCheck=checked=check
    if(alternate?.text)row[1]=alternate.text
   }
   if(e.behavior?.kind==='acquire'&&e.behavior.node===a.beat)prep(r,a,e.behavior.check)
  }catch(e){s.note=String(e);s.paused=true;s.blocked=true;return false}
  const script=!a.notFound&&chooseReply(r,a,'body/'+a.beat,e.replies?.[a.beat],{who:row[0]})
  if(script){
   const voice=a.voice??={}
   voice.tail=script.slice(1)
   voice.last=script[0][1]
  }else if(a.voice)delete a.voice.last
  append(w,script?script[0]:row,undefined,undefined,a.challenge&&a.beat===0?introLine(a.challenge):undefined);if(checked){const rows=checkRows(checked,a);if(opts.player)s.receipts=rows;else rows.forEach(x=>appendReceipt(w,x))}a.beat++;s.blocked=false;s.paused=false;return true
 }
 if(a.challenge&&!a.challenge.end){
  if(option!==undefined)return false
  try{
   const pending=opts.player&&w.messages.find(m=>m.roamLine===s.cue?.line)
   const prepared=pending&&pending.interaction?.kind==='action'&&pending.interaction.preparing
   const {row,line}=playInteraction(r,a,prepared?[pending.who,pending.text,pending.emotion]:undefined)
   if(prepared){
    Object.assign(pending,{who:row[0],text:row[1],emotion:row[2],interaction:line})
   }else append(w,row,'roamAction',undefined,line)
   a.nodeTaps=0;s.paused=false;s.blocked=false;return true}
  catch(error){s.paused=true;s.blocked=true;s.note=String(error);return false}
 }
 const offered=choiceOffers(w),options=offered.filter(o=>!o.disabledReason),pick=option===undefined?undefined:options[option];if(offered.length&&!pick||!offered.length&&option!==undefined)return false
 const next=structuredClone(r);let outcome,reply;let feedback:GrowthFeedback|undefined;let growth=pick?.growth??e.growth
 let chosenCheck:ReturnType<typeof roll>|undefined
 try{
  if(a.challenge)growth=settleInteraction(next,next.session!.action!)??growth
  if(pick?.check){
   chosenCheck=roll(next,next.session!.action!,'choice',pick.check.stat,pick.check.difficulty,undefined,pick.check)
   next.lastCheck=chosenCheck
  }
  if(e.behavior?.kind==='dispose'){const how=defaultDisposition(next,next.session!.action!);growth=how==='使用'?[0,3]:how==='出售'?[5,1]:[5,3]}
  if(e.behavior?.kind==='use-item'){const item=next.items.find(x=>x.id===a.item);if(item)growth=itemActivity(item)?.growth}
  outcome=settleEvent(next,next.session!.action!,pick?.value)
  if(a.notFound)growth=undefined
  if(growth){
   const [stat,amount]=growth,check=chosenCheck??Object.values(a.checks??{}).at(-1)
   feedback=creditGrowthFeedback(next,stat,check?.outcome==='失手'?1:check?.outcome==='勉强'?Math.min(2,amount):amount)
  }
  opts.checkCommit?.(a);if(!complete(next,a.serial,cat))return false
  if(chosenCheck&&pick?.check)reply=pick.check.result?.[chosenCheck.outcome==='顺利'?2:chosenCheck.outcome==='勉强'?1:0]??pick.result
  else if(pick?.result)reply=pick.result
  if(!e.stationary){recordMemory(next,a,outcome.text,reply??pick?.say);accountDirector(next,a)}
 }catch(error){s.note=error instanceof Error?error.message:'这次经历尚未提交';s.paused=true;s.blocked=true;return false}
 next.session!.blocked=false;next.session!.paused=false;w.roam=next;w.coins+=outcome.coins;if(e.stationary)w.stock+=e.stationary.stock
 const receipts:Receipt[]=[]
 function emit(row:DialogueLine,kind?:string,stat?:number,progress?:GrowthFeedback,choiceReceipt?:ChoiceReceipt){
  if(!opts.player)return append(w,row,kind,stat,undefined,progress,choiceReceipt)
  const phase=kind==='roamEcho'?'echo':kind==='roamTeam'||e.behavior?.kind==='meet'?'team':kind==='roamReward'||kind==='find'?'reward':'result'
  receipts.push({row,kind:kind??(row[0]<0?'roamResult':''),stat,phase,...(choiceReceipt?{choiceReceipt}:{}),...(progress?{growth:progress}:{})})
 }
 if(pick)emit([3,pick.say],undefined,undefined,undefined,{title:'接下来怎么做？',labels:offered.map(k=>k.label),selected:offered.indexOf(pick),disabledReasons:offered.map(k=>k.disabledReason??'')})
 if(chosenCheck&&pick?.check){
  for(const row of checkRows(chosenCheck,a)){if(opts.player)receipts.push(row);else appendReceipt(w,row)}
 }
 if(reply)emit([-1,reply])
 if(e.behavior?.kind==='meet'&&a.student!==undefined)emit([a.student,pick?.value==='邀请'?'好呀！那我就跟着老师啦。':'那就不打扰啦，老师路上小心！',pick?.value==='邀请'?'joy':'bow'])
 if(outcome.text)emit([-1,outcome.text],e.behavior?.kind==='meet'||e.behavior?.kind==='farewell'?'roamTeam':r.items.filter(x=>x.holder==='老师').length!==next.items.filter(x=>x.holder==='老师').length?'find':undefined)
 if(opts.player&&a.challenge?.consume.length){
  const used=a.challenge.consume.map(id=>r.items.find(x=>x.id===id)?.name).filter(Boolean)
  if(used.length)emit([-1,used.map(name=>'「'+name+'」').join('、')+' 已用完，不再携带。'],'find')
 }
 if(feedback&&feedback.amount>0)emit([-1,traitNames[feedback.stat]+(feedback.points?' +'+feedback.points:' 成长 +'+feedback.amount)],'roamReward',feedback.stat,feedback)
 const leaving=a.challenge?.units['p:teacher'].hp===0||sceneEnergy(next.session!.scene!).left===0
 if(opts.player){
  const session=next.session!
  session.cue=undefined
  session.leaving=leaving
  if(!a.challenge&&!receipts.some(x=>x.phase==='result'||x.phase==='team'||x.kind==='find')){
   receipts.unshift({row:[-1,'已完成 · '+eventTitle(a)],kind:'roamResult',phase:'result'})
  }
  session.receipts=receipts
  reveal(w,e)
 }else if(leaving)leaveExhausted(w)
 return true
}

function leaveExhausted(w:World){
 const s=w.roam.session!
 if(!s.scene||s.action)return
 s.note=sceneEnergy(s.scene).left===0?'精力耗尽，已离开当前场所。':'这次互动无法继续，已离开当前场所。'
 s.scene=null
 append(w,[-1,'忙完手里的事，离开这里，沿着小路继续前行。'],'roamTravel')
}


function eventTitle(a:RoamAction){
 const e=episodes[a.id]
 return a.challenge?[e.title??e.interaction?.goal,a.challenge.bound.name].filter(Boolean).join(' · '):localText(e.title??nodePace(a.id,0).verb,a.local)
}
function reveal(w:World,e?:typeof episodes[string]){
 const r=w.roam,s=r.session!,next=s.receipts?.shift()
 if(next){
  appendReceipt(w,next)
  s.cue=cue(next.phase,r.lines,e,{},next.growth?{taps:next.growth.amount*growthClicksPerUnit,verb:'成长',cost:0}:undefined)
 }else{
  s.cue=undefined
  delete s.receipts
  if(s.leaving){
   leaveExhausted(w)
   s.cue=cue('travel',r.lines)
   s.leaving=false
  }
 }
}
function selectEvent(w:World){
 const r=w.roam,s=r.session!
 s.cue=undefined
 for(let i=0;i<8;i++){
  const before=r.lines
  if(!playback(w,playbackToken(w),undefined,{manual:true}))return false
  if(s.blocked)return true
  if(s.action){
   const a=s.action
   append(w,[-1,eventTitle(a)],'roamDiscover')
   s.cue=cue('discover',r.lines,episodes[a.id])
   return true
  }
  if(r.lines!==before){
   s.cue=cue(s.scene?'arrival':'travel',r.lines)
   return true
  }
 }
 return false
}
export function currentCue(w:World){
 const s=w.roam.session,a=s?.action,c=s?.cue
 if(c?.phase==='choice'&&JSON.stringify(c.options)!==JSON.stringify(choices(w).map(x=>x.value??x.label)))return {...c,selected:undefined,done:0}
 return c??(a?.beat&&episodes[a.id]&&valid(w.roam,a)?resumeCue(w,a):undefined)
}
function choiceCue(w:World){
 const a=w.roam.session!.action!,e=episodes[a.id],available=choices(w)
 return {...cue('choice',w.roam.lines,e),selected:e.explicitChoice||(a.branch&&e.story&&((n)=>n?.kind==='choice'&&n.explicit)(currentBranch(storyProgram(e.story),a.branch)))||!available.length?undefined:0,options:available.map(x=>x.value??x.label)}
}
function bodyCue(w:World,a:RoamAction){
 const e=episodes[a.id],index=Math.max(0,a.beat-1),p=nodePace(a.id,index)
 const use=e.behavior?.kind==='use-item'&&index===1?w.roam.items.find(x=>x.id===a.item):undefined
 const verb=use?'使用':p.behavior
 const reading=e.freeRead||index>0&&index===e.lines.length-1&&e.lines[index][0]<0
 return cue('body',w.roam.lines,e,{taps:p.total,cost:reading?0:p.behavior==='搜寻'?5:3,verb},e.nodes?.[index])
}
function enterBody(w:World,a:RoamAction){
 const r=w.roam,s=r.session!,previous=r.lines
 if(!playback(w,playbackToken(w),undefined,{manual:true,player:true}))return false
 s.cue=bodyCue(w,a)
 // Auxiliary check badges and companion reactions do not own the current body input.
 s.cue.line=previous+1
 return true
}
function windUp(w:World,a:RoamAction){
 const r=w.roam,s=r.session!,e=episodes[a.id]
 try{
  const {who,line,special,emotion}=prepareInteraction(r,a)
  append(w,[who,line.speech??line.title,emotion],'roamAction',undefined,line)
  const taps=e.interaction?.taps
  s.cue=cue(special?'special':line.object?'enemy':'play',r.lines,e,
   {verb:line.object?'应对':line.played?'出牌':'稍候'},taps?{taps}:undefined)
  s.blocked=s.paused=false
  return true
 }catch(error){s.note=String(error);s.paused=s.blocked=true;return false}
}
function finishMove(w:World,a:RoamAction){
 const r=w.roam,s=r.session!
 if(!playback(w,playbackToken(w),undefined,{manual:true,player:true}))return false
 if(a.challenge!.end){
  if(a.branch){r.rng=a.challenge!.rng;a.branch.challengeRngSettled=true}
  const e=episodes[a.id],taps=e.interaction?.finishTaps
  s.cue=cue('result',r.lines,e,{},taps?{taps}:undefined)
 }else{
  // The previous move is committed even if the next actor cannot be loaded.
  s.cue=undefined
  windUp(w,a)
 }
 return true
}
// A legacy save may already be partway through reading a line. Never charge it twice.
function resumeCue(w:World,a:RoamAction){
 const e=episodes[a.id]
 if(a.beat===e.lines.length&&choiceOffers(w).length&&(a.nodeTaps===undefined||a.nodeTaps>=nodePace(a.id,a.beat-1).total))return choiceCue(w)
 const c=a.challenge?.end?cue('result',w.roam.lines,e):bodyCue(w,a)
 c.done=Math.min(c.total-1,a.nodeTaps??0)
 if(c.done)c.cost=0
 return c
}
export function advanceRoamClick(w:World,token:string,option?:number,checkCommit?:(a:RoamAction)=>void){
 const r=w.roam,s=r.session
 if(!s||w.area!==2||w.contacts||token!==playbackToken(w))return false
 const a=s.action
 if(a&&(!episodes[a.id]||!valid(r,a)))return false
 // Retrying a failed next preparation must not charge or replay the preceding move.
 if(a?.challenge&&a.beat===episodes[a.id].lines.length&&s.blocked&&!s.cue&&!a.challenge.end){
  if(option!==undefined||!windUp(w,a))return false
  s.inputSeq=(s.inputSeq??0)+1;return true
 }
 const c=s.cue??(a?.beat?resumeCue(w,a):undefined)
 if(option!==undefined&&c?.phase!=='choice')return false
 const ok=advancePhase(w,a,c,option,checkCommit)
 if(!ok)return false
 const live=w.roam.session!
 live.inputSeq=(live.inputSeq??0)+1
 return true
}
/** Only the current authored node is projected. Shared suffix stays in the declaration. */
function nextBranch(w:World,a:RoamAction,checkCommit?:(a:RoamAction)=>void){
 const r=w.roam,s=r.session!,e=episodes[a.id],program=storyProgram(e.story!),branch=a.branch!
 const before=structuredClone(branch),seed=r.rng
 try{
  const n=branchNext(program,branch,()=>draw(r))
  a.beat=e.lines.length
  if(!n)return playback(w,playbackToken(w),undefined,{manual:true,player:true,checkCommit})
  if(n.kind==='line'){
   const row:[...DialogueLine]=[...n.row];row[1]=localText(row[1],a.local);append(w,row);branch.last=row[1]
   s.cue=cue('body',r.lines,e,{taps:Math.max(4,Math.min(8,4+Math.floor([...row[1]].length/18))),verb:row[0]<0?'察看现场':'回应眼前的事'},n.pace);return true
  }
  if(n.kind==='choice'){s.cue=choiceCue(w);return true}
  if(n.kind==='check'){
   const plan={...n.plan,context:{...n.plan.context,target:[...new Set([...n.plan.context.target??[],...Object.values(a.local??{}).flatMap(v=>v.tags)])]}}
   const checked=roll(r,a,'branch:'+branch.current,plan.stat,plan.difficulty,undefined,plan)
   branch.values[n.key]=checked.outcome;r.lastCheck=checked;s.receipts=checkRows(checked,a)
   reveal(w,e);return true
  }
  if(n.kind==='reply'){
   const rows=chooseReply(r,a,'branch:'+branch.current,n.spec,{who:n.who})??[]
   if(!rows.length){s.cue=cue('body',r.lines,e,{taps:1,cost:0});return true}
   const [first,...rest]=rows;append(w,[first[0],localText(first[1],a.local),first[2]]);(a.voice??={}).tail=rest.map(row=>[row[0],localText(row[1],a.local),row[2]])
   s.cue=cue('body',r.lines,e,{cost:0});return true
  }
  if(n.kind==='acquire'){
   if(carried(r.items).length>=capacity){append(w,[-1,'行囊已满，先把东西留在原处。']);s.cue=cue('result',r.lines,e);return true}
   const scene=s.scene!
   a.prepared??=generate('walk-'+r.cohort+'-'+a.serial,scene.name,r.completed+1,n.items,()=>draw(r),'拾取',{relation:scene.siteKey??scene.relation,serial:scene.serial})
   append(w,[-1,a.prepared.name+' · '+Object.values(a.prepared.fields).join(' · ')],'roamPickup')
   s.cue=cue('pickup',r.lines,e);return true
  }
  if(n.kind==='challenge'){
   if(branch.confrontation)throw Error('本次故事已经发生过一次对峙')
   if(!a.challenge)bindInteraction(r,a)
   branch.confrontation=true
   if(a.notFound){append(w,[-1,'附近没有合适的互动对象。']);s.cue=cue('body',r.lines,e,{cost:0});return true}
   append(w,[-1,eventTitle(a)],'roamDiscover',undefined,introLine(a.challenge!))
   return windUp(w,a)
  }
  throw Error('不能直接显示此故事节点')
 }catch(error){a.branch=before;r.rng=seed;s.note=String(error);s.paused=s.blocked=true;return false}
}
function advanceBranch(w:World,a:RoamAction,c:Cue|undefined,option?:number,checkCommit?:(a:RoamAction)=>void){
 const r=w.roam,s=r.session!,e=episodes[a.id],branch=a.branch!,program=storyProgram(e.story!)
 if(branch.done)return playback(w,playbackToken(w),undefined,{manual:true,player:true,checkCommit})
 if(!c||c.phase==='discover'&&c.done+1>=c.total)return nextBranch(w,a,checkCommit)
 if(c.phase==='choice'){
  const live=choiceCue(w),selected=option??c.selected
  if(selected===undefined||!live.options?.[selected])return false
  if(selected!==c.selected){c.done=0;c.selected=selected}
  if(c.done+1>=c.total){
   const offered=choiceOffers(w),picked=selectBranch(program,branch,selected)
   append(w,[3,localText(picked.say,a.local)],undefined,undefined,undefined,undefined,{title:'接下来怎么做？',labels:offered.map(o=>o.label),selected})
   s.cue=cue('body',r.lines,e,{taps:2,cost:0});return true
  }
 }
 if(c.done+1<c.total){s.cue=c;c.done++;return true}
 const scene=s.scene!,energy=sceneEnergy(scene).left
 if(c.cost)scene.energy=Math.max(0,energy-c.cost)
 let ok=true
 if(c.phase==='play'||c.phase==='enemy'||c.phase==='special')ok=finishMove(w,a)
 else if(s.receipts?.length)reveal(w,e)
 else if(a.voice?.tail?.length){
  const row=a.voice.tail.shift()!;append(w,row);s.cue=cue('body',r.lines,e,{cost:0,taps:3})
 }else ok=nextBranch(w,a,checkCommit)
 if(!ok)scene.energy=energy
 return ok
}
function advancePhase(w:World,a:RoamAction|null,c?:Cue,option?:number,checkCommit?:(a:RoamAction)=>void){
 const r=w.roam,s=r.session!,scene=s.scene
 if(a?.branch)return advanceBranch(w,a,c,option,checkCommit)
 const commit=(pick?:number)=>playback(w,playbackToken(w),pick,{manual:true,player:true,checkCommit})
 if(!c){
  if(a)return enterBody(w,a)
  if(!scene&&!s.node){
   append(w,[-1,'从夏莱出发，沿着放学后的小路慢慢前行。'],'roamTravel')
   s.cue=cue('travel',r.lines)
   return true
  }
  return selectEvent(w)
 }
 if(c.phase==='choice'){
  if(!a)return false
  const live=choiceCue(w)
  if(!live.options.length)return false
  if(JSON.stringify(live.options)!==JSON.stringify(c.options)){
   // A changing option list must never reinterpret the last selected index.
   live.selected=undefined
   s.cue=live
   append(w,[-1,'情况有变，请重新选择。'])
   return true
  }
  const selected=option??c.selected
  if(selected===undefined||!live.options[selected])return false
  if(selected!==c.selected){c.done=0;c.selected=selected}
  if(c.done+1>=c.total)return commit(selected)
 }
 if(c.done+1<c.total){s.cue=c;c.done++;return true}
 if(!a){
  if(c.phase==='arrival'||c.phase==='travel')return selectEvent(w)
  reveal(w)
  return true
 }
 const e=episodes[a.id]
 const advance=()=>{
  switch(c.phase){
   case 'discover':return enterBody(w,a)
   case 'play':case 'enemy':case 'special':return finishMove(w,a)
   case 'body':case 'check':
    // The numeric result and card source are already frozen; this queue only reveals the receipt.
    if(s.receipts?.length){reveal(w,e);return true}
    if(c.phase==='check')delete s.receipts
    if(a.voice?.tail?.length){
     if(a.voice.tail.some(([n])=>n>=0&&n!==3&&(!s.companions.includes(n)||r.absent.includes(n))))a.voice.tail=[]
     else{
      if(!playback(w,playbackToken(w),undefined,{manual:true}))return false
      s.cue=cue('body',r.lines,e,{taps:3,verb:'交谈'},{cost:0})
      return true
     }
    }
    if(a.beat<e.lines.length)return enterBody(w,a)
    if(a.challenge&&!a.challenge.end)return windUp(w,a)
    if(choiceOffers(w).length){s.cue=choiceCue(w);return true}
    if(a.prepared){
     append(w,[-1,a.prepared.name+' · '+Object.values(a.prepared.fields).join(' · ')],'roamPickup')
     s.cue=cue('pickup',r.lines,e)
     return true
    }
    return commit()
   case 'pickup':case 'result':return commit()
   default:return false
  }
 }
 const before=scene?sceneEnergy(scene).left:undefined
 if(scene&&c.cost)scene.energy=Math.max(0,before!-c.cost)
 const ok=advance()
 if(!ok&&scene)scene.energy=before
 return ok
}
