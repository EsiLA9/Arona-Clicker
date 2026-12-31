import {bindChallenge,compileChallenges} from './challenge'
import {devices,deviceCards} from './challenge-sample'
import {resumeChallenge,startChallenge} from './challenge-runtime'
import {names,type DialogueLine} from './engine'
import {draw,type Roam,type RoamAction} from './roaming'
import {episodes} from './roaming-content'

const catalog=compileChallenges(episodes,devices,deviceCards)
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

export function playInteraction(r:Roam,a:RoamAction):DialogueLine{
 const run=resumeChallenge(catalog,a.challenge!,r,grants(a.id))
 const record=run.step()
 if(!record)throw Error('互动已结束')
 const c=run.state,event=catalog.entries.get(a.id)!
 const result=c.end?event.results.find(x=>x.id===c.end!.result)!.text:''
 let text='',who=-1
 if(record.owner!==undefined&&record.after){
  const id=record.owner
  who=id==='object'?-1:id==='p:teacher'?3:Number(id.slice(2))
  const actor=id==='object'?c.bound.name+' · ':''
  const move=id==='object'?catalog.presets.get(record.move?.name??'')?.label??record.move?.display:record.move?.display
  text=actor+(record.status==='executed'?move:record.status==='skipped'?'行动被打断':'暂时待机')
  text+=' · '+event.meter+' '+record.after.progress+' · 老师精力 '+record.after.energy
 }
 a.challenge=c
 return [who,[text,result].filter(Boolean).join('。')]
}

export function settleInteraction(r:Roam,a:RoamAction){
 const c=a.challenge
 if(!c)return
 if(!c.end)throw Error('互动尚未完成')
 r.rng=c.rng
 return episodes[a.id].interaction?.growth?.[c.end.result]
}
