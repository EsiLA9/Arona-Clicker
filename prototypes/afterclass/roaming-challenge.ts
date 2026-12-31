import {bindChallenge,compileChallenges} from './challenge'
import {dailyCards,dailyObjects} from './challenge-daily'
import {devices,deviceCards} from './challenge-sample'
import type {Skin} from './skins'
import {type ChallengeState,resumeChallenge,startChallenge} from './challenge-runtime'
import {names,type DialogueLine} from './engine'
import {draw,type Roam,type RoamAction} from './roaming'
import {episodes} from './roaming-content'

export const interactionCatalog=compileChallenges(episodes,[...devices,...dailyObjects],[...deviceCards,...dailyCards])
const catalog=interactionCatalog
const grants=(id:string)=>({itemGrants:episodes[id].interaction?.grants})
export function bindInteraction(r:Roam,a:RoamAction){
 if(!catalog.entries.has(a.id))return
 const scene=r.session!.scene!
 const bound=bindChallenge(catalog,a.id,a.serial,scene.tags,()=>draw(r),
  id=>!!names[id]&&!r.absent.includes(id)&&!r.session!.companions.includes(id))
 if(bound.kind==='not-found'){a.notFound=true;return}
 a.challenge=startChallenge(catalog,bound,r,episodes[a.id].interaction?.rules,grants(a.id)).state
}

// Reject an incompatible encounter locally. The rest of the roam save remains usable.
export function validInteraction(r:Roam,a:RoamAction){
 const c=a.challenge,event=catalog.entries.get(a.id)
 if(!c)return !event||a.notFound===true
 const b=c.bound,obj=catalog.objects.get(b?.ref)
 const option=event?.targets.find(t=>t.ref===b?.ref)
 if(!event||!option||!obj||!b||b.event!==a.id||b.serial!==a.serial||b.student!==obj.student||
   (b.problem!==undefined&&!option.problems?.some(p=>p.id===b.problem))||
   !Array.isArray(b.tags)||!Array.isArray(b.cards)||!b.cards.every(id=>catalog.presets.has(id))||
   !c.units?.object||!c.units['p:teacher']||!c.rules?.cards||!c.uses||!c.last||!Array.isArray(c.queue)||!Array.isArray(c.consume)||
   !Number.isSafeInteger(c.round)||c.round<0||c.queue.some(slot=>!slot||!c.units[slot.owner]||
     (slot.move&&(!c.units[slot.move.recipient]||!Array.isArray(slot.move.behavior?.actions))))||
   !Number.isSafeInteger(c.cursor)||c.cursor<0||c.cursor>c.queue.length||
   !Number.isSafeInteger(c.remaining)||c.remaining<(c.end?0:1)||!Number.isSafeInteger(c.rng)||
   (c.end&&!event.results.some(row=>row.id===c.end!.result)))return false
 if(b.student!==undefined&&(r.absent.includes(b.student)||r.session?.companions.includes(b.student)))return false
 for(const owner of Object.keys(c.units)){
  if(owner==='object'||owner==='p:teacher')continue
  const actor=Number(owner.slice(2))
  if(!r.session?.companions.includes(actor)||r.absent.includes(actor))return false
 }
 return c.consume.every(id=>r.items.some(x=>x.id===id&&x.holder==='老师'&&x.state==='携带'))
}

export function interactionPace(a:RoamAction){
 const config=episodes[a.id].interaction
 const done=!!a.challenge?.end
 const total=done?config?.finishTaps??1:config?.taps??2
 return {total:Math.max(1,Math.min(8,Math.trunc(total))),verb:done?'结束这次互动':'继续处理'+a.challenge!.bound.name}
}

// History keeps presentation values only. Never consult a newer encounter for old card text.
type Identity={serial:number;ref:string;name:string;meter:string;student?:number}
export type InteractionLine=Identity & (
 {kind:'intro';tags:string[];progress:number} |
 {kind:'action';object:boolean;title:string;stat?:number;skill?:boolean;related?:number;group?:string;grade?:string;description?:string;skin:Skin
  preparing?:boolean;played?:boolean;speech?:string;slow?:boolean;energy:number;effects:string[];change?:{teacher:boolean;before:number;after:number;max:number}
  result?:string;end?:NonNullable<ChallengeState['end']>['kind']}
)
function identity(c:ChallengeState):Identity{
 const {serial,ref,name,student,event}=c.bound
 return {serial,ref,name,student,meter:catalog.entries.get(event)!.meter}
}
export function introLine(c:ChallengeState):InteractionLine{
 return {...identity(c),kind:'intro',tags:[...c.bound.tags],progress:c.bound.progress}
}

export function prepareInteraction(r:Roam,a:RoamAction){
 const run=resumeChallenge(catalog,a.challenge!,r,grants(a.id))
 const slot=run.preview()
 if(!slot)throw Error('当前没有待执行的行动')
 const c=run.state,object=slot.owner==='object',who=object?-1:slot.owner==='p:teacher'?3:Number(slot.owner.slice(2))
 const move=slot.cancelled?undefined:slot.move
 const title=(object&&move?catalog.presets.get(move.name)?.label:undefined)??move?.display??(slot.cancelled?'行动受阻':'稍候')
 const lines=move&&episodes[a.id].interaction?.dialogue?.[move.name]
 const used=move?Object.entries(c.uses).reduce((n,[key,count])=>key.endsWith('/'+move.name)?n+count:n,0):0
 const source=move?.source,held=source?.kind==='item'?r.items.find(x=>x.id===source.id):undefined
 const speech=held?'试试这件「'+held.name+'」吧。':lines?.length?lines[used%lines.length]:move?.description||title
 const line:InteractionLine={...identity(c),kind:'action',object,title,preparing:true,played:!!move,speech,
  stat:move?.stat,skill:move?.skill,related:move?.related,group:move?.group,grade:move?.grade,
  skin:c.skin,description:move?.description,slow:move?.slow,effects:[],energy:0}
 a.challenge=c
 return {line,who,special:!!move?.reaction?.exit?.result}
}

export function playInteraction(r:Roam,a:RoamAction):{row:DialogueLine;line:InteractionLine}{
 const previous=a.challenge!
 const run=resumeChallenge(catalog,previous,r,grants(a.id))
 const record=run.step()
 if(!record)throw Error('互动已结束')
 const c=run.state,event=catalog.entries.get(a.id)!
 const result=c.end?event.results.find(x=>x.id===c.end!.result)!.text:undefined
 const id=record.owner,object=id==='object'
 const who=!id||object?-1:id==='p:teacher'?3:Number(id.slice(2))
 const move=record.status==='executed'?record.move:undefined
 const preset=object&&move?catalog.presets.get(move.name):undefined
 const title=preset?.label??move?.display??(record.status==='blocked'?'无法继续':record.status==='skipped'?'跳过本次行动':'暂时待机')
 const lines=move&&episodes[a.id].interaction?.dialogue?.[move.name]
 const used=move?Object.entries(c.uses).reduce((n,[key,count])=>key.endsWith('/'+move.name)?n+count:n,0):0
 const speech=lines?.length?lines[(used-1)%lines.length]:
  record.status==='standby'?'……':record.status==='skipped'?(object?'……':'啊，慢了一步。'):undefined
 const effects:string[]=[]
 const line:InteractionLine={...identity(c),kind:'action',object,title,played:!!move,speech,stat:move?.stat,skill:move?.skill,related:move?.related,group:move?.group,grade:move?.grade,
  skin:c.skin,description:preset?.description??move?.description,slow:move?.slow,effects,
  energy:(record.costAfter??0)-(record.costBefore??0),end:c.end?.kind,result}
 for(const key of ['object','p:teacher']){
  const before=previous.units[key],after=c.units[key]
  if(before.hp!==after.hp)line.change={teacher:key==='p:teacher',before:before.hp,after:after.hp,max:after.base.maxHP}
  for(const prop of ['weakness','shield'] as const){
   const delta=after[prop]-before[prop]
   if(delta)effects.push((prop==='weakness'?(delta<0?'利用弱点':'弱点'):'护盾')+' '+(delta>0?'+':'')+(prop==='weakness'?Math.abs(delta):delta))
  }
 }
 for(const item of c.consume.slice(previous.consume.length)){
  const held=r.items.find(x=>x.id===item)
  if(held)effects.push('使用「'+held.name+'」')
 }
 const text=[(object?c.bound.name+' · ':'')+title,...effects,event.meter+' '+c.units.object.hp,
  '老师精力 '+c.units['p:teacher'].hp,result].filter(Boolean).join(' · ')
 a.challenge=c
 return {row:[who,text,who>=0&&who<3?(c.end?.kind==='special'||c.end?.kind==='success'?'joy':!move?'sweat':move.group==='观察'?'question':undefined):undefined],line}
}

export function settleInteraction(r:Roam,a:RoamAction){
 const c=a.challenge
 if(!c)return
 if(!c.end)throw Error('互动尚未完成')
 r.rng=c.rng
 return episodes[a.id].interaction?.growth?.[c.end.result]
}
