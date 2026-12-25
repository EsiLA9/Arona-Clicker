import {icon} from './art'
import type {Unit} from './scene'

const esc=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const shieldArt='<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 21 7v5c0 5-5 8-9 10-4-2-9-5-9-10V7Z"/><path d="m8 12 3 3 5-6" stroke-linecap="round"/></svg>'
const art=(id:string)=>icon(id).replace('<svg ','<svg aria-hidden="true" ')
function badge(kind:string,name:string,detail:string,svg:string,count?:number){
  const label=count===undefined?name:name+' '+count
  return `<span class="tripBuffBadge" tabindex="0" role="img" title="" aria-label="${esc(label+': '+detail)}" data-trip-buff="${kind}" data-buff-name="${esc(label)}" data-buff-detail="${esc(detail)}">${svg}${count===undefined?'':'<span>'+count+'</span>'}</span>`
}
/** A unit's visible badges are only a read of its current state. */
export function tripBuffs(unit:Unit){
  if(!unit.hp)return ''
  const rows=[]
  if(unit.shield>0)rows.push(badge('shield','护盾','抵挡接下来合计 '+unit.shield+' 点'+unit.meter+'损失；实际抵挡后消耗，离开本场清除。',shieldArt,unit.shield))
  if(unit.weakness>0)rows.push(badge('weakness','弱点','下一次有效降低'+unit.meter+'的行动额外推进 '+unit.weakness+' 点，随后消耗。',art('aim'),unit.weakness))
  if(unit.trait&&!unit.traitUsed){
    const trait=unit.trait,when=trait.when==='enter'?'进入场景时':'首次真正损失数值且仍可行动时'
    const detail='本场'+when+'触发一次，获得 '+trait.amount+' 点'+(trait.buff==='shield'?'护盾':'弱点')+'。'
    rows.push(badge('trait',trait.name,detail,art('star')))
  }
  return rows.length?'<span class="tripBuffs">'+rows.join('')+'</span>':''
}

/** The two side panes clip their contents as they scroll. One read-only hint sits outside them. */
export function attachTripBuffHints(root:HTMLElement){
  const controller=new AbortController(),signal=controller.signal
  const tip=document.createElement('div')
  tip.className='tripBuffHint';tip.id='trip-buff-hint';tip.setAttribute('role','tooltip')
  const title=document.createElement('strong'),detail=document.createElement('div')
  tip.append(title,detail)
  let active:HTMLElement|undefined
  const badgeFor=(node:EventTarget|null)=>{
    const badge=node instanceof Element?node.closest<HTMLElement>('[data-trip-buff]'):null
    return badge&&root.contains(badge)?badge:undefined
  }
  const hide=()=>{
    active?.removeAttribute('aria-describedby');active=undefined;tip.remove()
  }
  const show=(badge:HTMLElement)=>{
    if(active===badge&&tip.isConnected)return
    hide();active=badge
    title.textContent=badge.dataset.buffName??''
    detail.textContent=badge.dataset.buffDetail??''
    tip.style.visibility='hidden';tip.style.left='0px';tip.style.top='0px'
    document.body.append(tip)
    badge.setAttribute('aria-describedby',tip.id)
    const r=badge.getBoundingClientRect(),size=tip.getBoundingClientRect(),margin=8,gap=6
    const x=Math.min(Math.max(margin,r.left+(r.width-size.width)/2),Math.max(margin,innerWidth-size.width-margin))
    const preferred=r.bottom+gap,y=preferred+size.height<=innerHeight-margin?preferred:Math.max(margin,r.top-size.height-gap)
    tip.style.left=x+'px';tip.style.top=y+'px';tip.style.visibility=''
  }
  root.addEventListener('pointerover',e=>{const badge=badgeFor(e.target);if(badge&&!e.buttons)show(badge)},{signal})
  root.addEventListener('pointerout',e=>{
    if(badgeFor(e.target)===active&&badgeFor(e.relatedTarget)!==active&&document.activeElement!==active)hide()
  },{signal})
  root.addEventListener('focusin',e=>{const badge=badgeFor(e.target);if(badge)show(badge);else hide()},{signal})
  root.addEventListener('focusout',e=>{if(badgeFor(e.target)===active&&badgeFor(e.relatedTarget)!==active)hide()},{signal})
  window.addEventListener('pointerdown',hide,{signal,capture:true})
  window.addEventListener('scroll',hide,{signal,capture:true})
  window.addEventListener('resize',hide,{signal})
  window.addEventListener('blur',hide,{signal})
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&tip.isConnected){e.stopPropagation();hide()}
  },{signal,capture:true})
  return ()=>{controller.abort();hide()}
}
