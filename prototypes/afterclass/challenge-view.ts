import {checkGrade,type CheckCardLine,type CheckOpponent,type Check} from './roaming-check'
import {avatar,icon} from './art'
import {traitNames} from './translation'
import {renderVisualCard,type VisualCardSpec} from './encounter-card-inspection'
import type {InteractionLine} from './roaming-challenge'
import {meterAppearance} from './meter-appearance'
import type {Unit} from './scene'
import {episodes} from './roaming-content'
import {names,type World} from './engine'
import './challenge-view.css'

type Action=Extract<InteractionLine,{kind:'action'}>
export const encounterView={cardsPerSide:3}
const esc=(s:string)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const signed=(n:number)=>n>0?'+'+n:String(n).replace('-','−')
const endings={special:'特殊解法',success:'顺利完成',failure:'精力耗尽',blocked:'无法继续',timeout:'时间到了'}

const portraits:Record<string,string>={
 forms:'<path fill="#fff" d="M8 9h25v33H8z"/><path fill="#fff5d3" d="M14 5h25v32H14z"/><path d="M20 14h13m-13 6h13m-13 6h8"/>',
 balloon:'<path fill="#ff99ac" d="m24 3 6 10 12 2-8 9 2 12-12-6-12 6 2-12-8-9 12-2Z"/><path d="M24 30q-7 6 0 9t-3 7"/>',
 cart:'<path fill="#ffc471" d="M13 13h25v17H13z"/><path d="M24 13v7M4 8h5l2 24h31"/><circle cx="16" cy="37" r="4" fill="#fff"/><circle cx="37" cy="37" r="4" fill="#fff"/>',
 radio:'<path d="m10 17 25-13"/><rect x="5" y="16" width="38" height="24" rx="4" fill="#ffe6b0"/><circle cx="16" cy="28" r="7" fill="#fff"/><path d="M28 24h10m-10 5h10m-10 5h5"/>'
}
portraits.receipts=portraits.forms
for(const [ref,fur] of [['ginger','#ffbf73'],['tuxedo','#8492a6']])
 portraits[ref]='<path fill="'+fur+'" d="M6 23 7 6l11 8q6-2 12 0L41 6l1 17q6 18-18 18T6 23Z"/><path fill="#fff" stroke="none" d="M12 35q12-25 24 0-11 10-24 0"/><path d="M15 24v3m18-3v3m-11 3h4l-2 2zm-20 1 9 1m22 0 9-1"/>'

export function objectFace(line:InteractionLine){
 if(line.student!==undefined)return avatar(line.student)
 const image=Object.hasOwn(portraits,line.ref)?portraits[line.ref]:line.ref==='printer'?
  '<path fill="#f9fcff" d="M15 5h18v15H15z"/><rect x="7" y="15" width="34" height="21" rx="5" fill="#80cee4"/><path d="M12 30h24" stroke-width="4"/><path d="M15 28h18v14H15z" fill="white"/><path d="M19 33h10m-10 4h7"/><circle cx="33" cy="21" r="2" fill="#ffe794"/>':
  '<path fill="#fff" d="M7 15 24 6l17 9v19l-17 9-17-9z"/><path d="m7 15 17 9 17-9M24 24v19M15 11l17 9v8"/>'
 return '<svg aria-hidden="true" class="face encounterFace" viewBox="0 0 48 48" stroke="#315c7b" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none">'+image+'</svg>'
}
export function actionBubble(line:Action,who?:number,seq=0){
 const speech=line.speech||line.description||line.title
 const delta=line.change
 const summary=[line.title,...line.effects,delta?(delta.teacher?(line.teamMeter??'精力'):line.meter)+' '+signed(delta.after-delta.before):''].filter(Boolean)
 const bubble='<div class="bubble">'+esc(speech)+'</div>'
 const card=who!==undefined&&(line.played??(line.object||line.group))?'<span class="encHangingCard">'+miniCard(line,who,seq)+'</span>':''
 return (card?'<div class="encActionBubble">'+bubble+card+'</div>':bubble)+((line.played||!line.preparing)?'<small class="walkImpact">'+esc(line.preparing?'准备 · '+line.title:summary.join(' · '))+'</small>':'')
}
/** Presentation only: a completed check borrows the compact hanging card, not a battle state. */
export function checkActionBubble(card:CheckCardLine,speech:string,seq:number){
 const source=card.source.kind==='gear'?'装备 '+card.source.name:card.source.kind==='item'?'随身物品':card.source.kind==='story'?'临时授予':card.source.kind==='taught'?'教学':card.source.kind==='unique'?'固有技能':'基础能力'
 return actionBubble({kind:'action',serial:0,ref:card.id,name:card.name,meter:'检定',object:false,title:card.name,
  stat:card.stat,related:card.related,skill:card.skill,group:card.group,grade:card.grade,description:card.description+' · '+traitNames[card.stat]+' '+card.raw+' · 来源 '+source,
  skin:'标准',played:true,speech,effects:[card.effect],energy:0},card.actor==='teacher'?3:card.actor,seq)
}
export function checkOpponentBubble(c:CheckOpponent,speech:string,seq:number){
 const effect=c.mode==='silver'?'指定能力':c.mode==='combo'?'组合 · 难度 '+c.difficulty:'难度 '+c.difficulty
 const description=c.mode==='silver'?'拥有并使用指定的能力卡即可解决，不进行随机数值检定。':c.mode==='combo'?'必须有老师与学生两张适用的卡，再按同一次判定比较结果。':c.rankComparison?'实际比较等级低于要求则失手，相等为勉强，高于则顺利。现场、工具、运气及协助计入比较。':'卡牌评级、现场与工具、随机结果共同决定是否克服此条件。'
 const grade=c.mode==='normal'?checkGrade(c.difficulty):''
 const card=renderVisualCard({type:'条件',grade,group:c.group,stat:c.dimension,title:c.mode==='normal'?traitNames[c.dimension]+'要求':c.mode==='silver'?'指定解法':'协作要求',target:c.name,description:description+(c.required?.length?' 需要：'+c.required.join(' + ')+'。':''),effect},'small',{seq})
 return '<div class="encActionBubble"><div class="bubble">'+esc(speech)+'</div><span class="encHangingCard">'+card+'</span></div><small class="walkImpact">'+esc(effect)+'</small>'
}
// A temporary consequence card, derived exclusively from the committed check snapshot.
export function checkResultCard(c:Check,seq:number){
 const effective=c.difficulty+c.total,grade=checkGrade(effective),required=checkGrade(c.difficulty)
 return renderVisualCard({type:'结果',title:c.outcome,grade,stat:c.dimension,group:c.cards?.[0]?.group??'观察',effect:'实际 '+grade+' '+(c.total<0?'<':c.total===0?'=':'>')+' '+required,target:traitNames[c.dimension]+'检定',description:'卡牌等级与现场、工具、运气和协助合计后的实际等级。',details:['卡面 '+checkGrade(c.rank),'环境 '+signed(c.environment),'工具 '+signed(c.tool),'运气 '+signed(c.luck),'协助 '+signed(c.assist)]},'small',{seq})
}
export function actionFooter(line:Action){
 if(!line.end)return ''
 const special=line.end==='special'
 return '<div class="encEnd '+esc(line.end)+'"><b>'+icon(special?'star':line.end==='success'?'check':'pin')+
  (line.end==='failure'?(esc(line.teamMeter??'精力')+'耗尽'):endings[line.end])+(special?' · '+esc(line.title):'')+'</b><span>'+esc(line.result??'')+'</span></div>'
}

function miniCard(line:Action,who:number,seq:number){
 const actor=line.object?line.name:names[who]??'老师'
 const effect=line.preparing?'准备中':line.end==='special'?'特殊解法':line.change?(line.change.teacher?(line.teamMeter??'精力'):line.meter)+' '+signed(line.change.after-line.change.before):line.effects[0]??line.meter
 const snapshot:VisualCardSpec={group:line.group??'观察',skin:line.skin,type:line.object?'意图':line.skill?'技能':'普通',grade:line.grade??'',stat:line.stat,related:line.related,skill:!!line.skill,title:line.title,target:actor,description:line.description??line.speech??line.title,effect,details:[...line.effects,...(line.change?[(line.change.teacher?(line.teamMeter??'精力'):line.meter)+' '+line.change.before+' → '+line.change.after]:[])],energy:line.energy?('ϟ'+signed(line.energy)):'',badge:line.slow?'低速':''}
 return renderVisualCard(snapshot,'small',{seq,seed:seq+line.serial*31,preparing:line.preparing})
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
 function side(label:string,unit:Unit,intro:string,cards:string[],right=false){
  const {hp,base:{maxHP}}=unit
  const percent=Math.min(100,Math.max(0,100*hp/Math.max(1,maxHP)))
  const appearance=meterAppearance(unit.meterWeights??(right?event?.challenge?.objectMeter:event?.challenge?.teamMeter?.weights),unit.kind)
  return '<div class="encSide '+(right?'encEnemy':'encTeam')+'" style="'+appearance.style+'">'+
   '<div class="encInfo"><div class="encMeter" title="'+esc(appearance.label)+'"><b>'+esc(label)+'</b><span>'+hp+' <small>/ '+maxHP+'</small></span></div>'+
   '<div class="encTrack"><i style="width:'+percent+'%"></i></div>'+
   '<div class="encCaption" title="'+esc(intro)+'">'+esc(intro)+'</div></div>'+
   '<div class="encHand">'+cards.join('')+'</div></div>'
 }
 return '<div class="encHeader" style="--slots:'+limit+'">'+
  side('老师'+c.units['p:teacher'].meter,c.units['p:teacher'],copy?.goal??'处理眼前的问题',team)+
  '<div class="encMid"><b>VS</b>'+history+'</div>'+
  side(c.bound.name+' · '+c.units.object.meter,c.units.object,copy?.opponent??c.bound.name,enemy,true)+'</div>'
}
