import {finishText,type Unit} from './scene'
import {tripBuffs} from './trip-buffs'
import {actionImpacts,showTripImpacts,type TripPlayback} from './trip'

function paintUnit(actor:HTMLElement,u:Unit){
  const name=actor.querySelector<HTMLElement>('.tripName')!
  name.textContent=(actor.dataset.unitName??name.textContent)+(!u.hp?' · '+finishText(u.done??u.finish):'')
  name.title=name.textContent
  actor.toggleAttribute('data-finished',!u.hp)
  if(actor.hasAttribute('data-opened'))actor.dataset.opened=String(!u.hp)
  const meters=Array.from(actor.querySelectorAll<HTMLElement>('.tripMeter'))
  for(const [i,value,max] of [[0,u.hp,u.base.maxHP],[1,u.sCost,u.base.maxSCost]]){
    const meter=meters[i]
    if(!meter)continue
    meter.querySelector<HTMLElement>('i i')!.style.width=(100*value/max)+'%'
    meter.lastElementChild!.textContent=value+'/'+max
  }
  const row=actor.querySelector('.tripNameRow')!
  row.querySelector('.tripBuffs')?.remove()
  row.insertAdjacentHTML('beforeend',tripBuffs(u))
}
function visibleCenter(el:HTMLElement){
  const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
  const pane=el.closest('.side')?.getBoundingClientRect()
  if(!r.width||!r.height||x<0||x>innerWidth||y<0||y>innerHeight)return
  if(pane&&pane.width&&(x<pane.left||x>pane.right||y<pane.top||y>pane.bottom))return
  return {x,y}
}
function flyingCard(source:HTMLElement,target:HTMLElement,duration:number){
  const a=visibleCenter(source),b=visibleCenter(target)
  if(!a||!b)return
  const copy=source.cloneNode(true) as HTMLElement
  copy.classList.add('tripPlayCard')
  for(const attr of ['data-aim','data-move','role','aria-expanded','tabindex'])copy.removeAttribute(attr)
  copy.setAttribute('aria-hidden','true')
  copy.style.left=(a.x-(source.offsetWidth||98)/2)+'px'
  copy.style.top=(a.y-(source.offsetHeight||120)/2)+'px'
  copy.style.setProperty('--trip-tilt',getComputedStyle(source).getPropertyValue('--trip-tilt')||'4deg')
  copy.style.setProperty('--trip-flight-x',(b.x-a.x)+'px')
  copy.style.setProperty('--trip-flight-y',(b.y-a.y)+'px')
  copy.style.setProperty('--trip-step-ms',duration+'ms')
  document.body.append(copy)
  return copy
}

/** Present a committed round only. No decisions, rewards or runtime writes occur here. */
export function playTripRound(root:HTMLElement,playback:TripPlayback,showCards:()=>boolean,reveal:(end:number,items:number)=>void,done:()=>void){
  const actors=new Map(Array.from(root.querySelectorAll<HTMLElement>('.tripFace[data-aim]'),el=>[el.dataset.aim!,el] as const))
  const cards=new Map(Array.from(root.querySelectorAll<HTMLElement>('.tripCard[data-aim]'),el=>[el.dataset.aim!,el] as const))
  const original=new Map<string,Unit>()
  const controls=Array.from(root.querySelectorAll<HTMLButtonElement|HTMLSelectElement>('.storyPress,.tripItemsButton,.skinSelect'),el=>({el,disabled:el.disabled}))
  const verb=root.querySelector<HTMLElement>('.storyPress .storyVerb'),oldVerb=verb?.textContent??''
  let timer:number|undefined,copy:HTMLElement|undefined,clearImpact:(()=>void)|undefined,stopped=false,index=0
  root.classList.add('tripPlaying');root.setAttribute('aria-busy','true')
  controls.forEach(({el})=>el.disabled=true)
  if(verb)verb.textContent='行动演出中…'
  function cancel(){
    if(stopped)return
    stopped=true
    if(timer!==undefined)window.clearTimeout(timer)
    copy?.remove();clearImpact?.()
    root.classList.remove('tripPlaying');root.removeAttribute('aria-busy')
    for(const [id,u] of original){const actor=actors.get(id);if(actor){paintUnit(actor,u);actor.classList.remove('tripFinishedNow')}}
    cards.forEach(el=>{el.classList.remove('tripPlayed','tripCardFading','tripInterrupted');el.style.removeProperty('--trip-step-ms')})
    controls.forEach(({el,disabled})=>el.disabled=disabled)
    if(verb)verb.textContent=oldVerb
  }
  function wait(ms:number,fn:()=>void){
    timer=window.setTimeout(()=>{timer=undefined;if(!stopped)fn()},ms)
  }
  function next(){
    const step=playback.steps[index++]
    if(!step){
      reveal(playback.messageEnd,playback.finalItems)
      wait(120,()=>{cancel();done()})
      return
    }
    const source=cards.get(step.id),target=cards.get(step.target)??actors.get(step.target)
    const motion=showCards()
    if(source&&target&&motion&&step.status==='executed'&&step.target!==step.owner&&step.target!==step.id)
      copy=flyingCard(source,target,290)
    const travel=copy?290:motion?155:90
    if(source){
      if(copy)source.classList.add('tripPlayed')
      else{source.style.setProperty('--trip-step-ms',travel+'ms');source.classList.add('tripCardFading')}
    }
    wait(travel,()=>{
      copy?.remove();copy=undefined
      source?.classList.add('tripPlayed')
      for(const {id,before,after} of step.changes){
        const actor=actors.get(id)
        if(!actor)continue
        if(!original.has(id))original.set(id,before)
        paintUnit(actor,after)
        if(before.hp&&!after.hp)actor.classList.add('tripFinishedNow')
      }
      if(step.interrupted)cards.get(step.interrupted)?.classList.add('tripInterrupted')
      clearImpact?.();clearImpact=showTripImpacts(root,actionImpacts(step))
      reveal(step.messageEnd,step.itemCount)
      wait(motion?170:95,next)
    })
  }
  reveal(playback.headingEnd,playback.initialItems)
  wait(50,next)
  return cancel
}
