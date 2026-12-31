import {avatar,icon} from './art'
import {compactCard,cardTilt} from './training'
import type {InteractionLine} from './roaming-challenge'
import {episodes} from './roaming-content'
import {names,type World} from './engine'
import './challenge-view.css'

type Action=Extract<InteractionLine,{kind:'action'}>
export const encounterView={cardsPerSide:3}
const esc=(s:string)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const signed=(n:number)=>n>0?'+'+n:String(n).replace('-','−')
const endings={special:'特殊解法',success:'顺利完成',failure:'精力耗尽',blocked:'无法继续',timeout:'时间到了'}

export function objectFace(line:InteractionLine){
 if(line.student!==undefined)return avatar(line.student)
 const image=line.ref==='printer'?
  '<path fill="#f9fcff" d="M15 5h18v15H15z"/><rect x="7" y="15" width="34" height="21" rx="5" fill="#80cee4"/><path d="M12 30h24" stroke-width="4"/><path d="M15 28h18v14H15z" fill="white"/><path d="M19 33h10m-10 4h7"/><circle cx="33" cy="21" r="2" fill="#ffe794"/>':
  '<path fill="#fff" d="M7 15 24 6l17 9v19l-17 9-17-9z"/><path d="m7 15 17 9 17-9M24 24v19M15 11l17 9v8"/>'
 return '<svg aria-hidden="true" class="face encounterFace" viewBox="0 0 48 48" stroke="#315c7b" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none">'+image+'</svg>'
}
export function actionBubble(line:Action){
 const speech=line.speech||line.description||line.title
 return '<div class="bubble">'+esc(speech)+'</div>'
}
export function actionFooter(line:Action){
 if(!line.end)return ''
 const special=line.end==='special'
 return '<div class="encEnd '+esc(line.end)+'"><b>'+icon(special?'star':line.end==='success'?'check':'pin')+
  endings[line.end]+(special?' · '+esc(line.title):'')+'</b><span>'+esc(line.result??'')+'</span></div>'
}

function miniCard(line:Action,who:number,seq:number){
 const actor=line.object?line.name:names[who]??'老师'
 const detail=[actor+' · '+line.title,line.grade,line.slow?'低速':'',line.description,
  line.energy?'技力 '+signed(line.energy):'',...line.effects,
  line.change?(line.change.teacher?'精力':line.meter)+' '+signed(line.change.after-line.change.before):''].filter(Boolean).join(' · ')
 // Stable visual variation without consuming the encounter RNG.
 const seed=Math.imul(seq+line.serial*31,0x9e3779b1)>>>0
 const tilt=cardTilt(seed/2**32,(seed%997)/997)
 const effect=line.end==='special'?'特殊解法':line.change?(line.change.teacher?'精力':'进度')+' '+signed(line.change.after-line.change.before):line.effects[0]??line.meter
 const face=compactCard({group:line.group??'观察',skin:line.skin,type:line.object?'意图':line.skill?'技能':'普通',
  grade:esc(line.grade??''),related:line.related,badge:line.slow?'低速':'',title:esc(line.title),target:esc(actor),
  effect:'<span class="tripEffectText">'+esc(effect)+'</span>',energy:line.energy?'<span>ϟ'+signed(line.energy)+'</span>':''})
 return '<div class="actionTile tripCard '+(line.skill?'rare':'')+'" data-stat="'+esc(String(line.stat??''))+
  '" data-play="'+seq+'" style="--trip-tilt:'+tilt.toFixed(2)+'deg" title="'+esc(detail)+'" aria-label="'+esc(detail)+'">'+face+'</div>'
}

// The log already contains every executed action. Keep the newest N on each side.
export function encounterHeader(w:World,history:string){
 const c=w.roam.session?.action?.challenge
 if(!c?.bound||!c.units?.object||!c.units['p:teacher'])return ''
 const event=episodes[c.bound.event],copy=event?.interaction
 const limit=Math.max(1,Math.floor(encounterView.cardsPerSide))
 const team:string[]=[],enemy:string[]=[]
 for(let j=w.messages.length-1;j>=0&&(team.length<limit||enemy.length<limit);j--){
  const msg=w.messages[j],line=msg.interaction
  if(!line||line.serial!==c.bound.serial)continue
  if(line.kind==='intro')break
  if(!(line.played??(line.object||line.group)))continue
  const side=line.object?enemy:team
  if(side.length<limit)side.unshift(miniCard(line,msg.who,msg.roamLine??0))
 }
 function side(label:string,unit:{hp:number;base:{maxHP:number}},intro:string,cards:string[],right=false){
  const {hp,base:{maxHP}}=unit
  const percent=Math.min(100,Math.max(0,100*hp/Math.max(1,maxHP)))
  return '<div class="encSide '+(right?'encEnemy':'encTeam')+'">'+
   '<div class="encMeter"><b>'+esc(label)+'</b><span>'+hp+' <small>/ '+maxHP+'</small></span></div>'+
   '<div class="encTrack"><i style="width:'+percent+'%"></i></div>'+
   '<div class="encCaption" title="'+esc(intro)+'">'+esc(intro)+'</div>'+
   '<div class="encHand">'+cards.join('')+'</div></div>'
 }
 return '<div class="encHeader" style="--slots:'+limit+'">'+
  side('老师精力',c.units['p:teacher'],copy?.goal??'处理眼前的问题',team)+
  '<div class="encMid"><b>VS</b>'+history+'</div>'+
  side(c.bound.name+' · '+(event?.challenge?.meter??'进度'),c.units.object,copy?.opponent??c.bound.name,enemy,true)+'</div>'
}
