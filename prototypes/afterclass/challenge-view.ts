import {avatar,icon} from './art'
import {cardArt} from './card-art'
import type {InteractionLine} from './roaming-challenge'
import type {ChallengeState} from './challenge-runtime'
import './challenge-view.css'

type Action=Extract<InteractionLine,{kind:'action'}>
const show={description:true,tags:true,summary:true}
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
function gauge(label:string,before:number,after:number,max:number,teacher=false){
 const percent=(v:number)=>Math.min(100,Math.max(0,100*v/Math.max(max,1)))+'%'
 return '<div class="encGauge'+(teacher?' teacher':'')+'"><span>'+esc(label)+'</span><b>'+
  (before===after?'':before+' → ')+after+' / '+max+'</b>'+
  (before===after?'':'<em class="'+(after>before?'positive':'')+'">'+signed(after-before)+'</em>')+
  '<div class="encTrack"><i style="--from:'+percent(before)+';width:'+percent(after)+'"></i></div></div>'
}
export function introduction(line:Extract<InteractionLine,{kind:'intro'}>){
 const tags=show.tags?line.tags.map(x=>'<small>'+esc(x)+'</small>').join(''):''
 return '<div class="encIntro">'+objectFace(line)+'<div><div class="encName"><b>'+esc(line.name)+'</b>'+tags+
  '</div>'+gauge(line.meter,line.progress,line.progress,line.progress)+'</div></div>'
}
export function actionBubble(line:Action){
 const art=line.group?cardArt(line.group,line.skin):icon(line.object?'bolt':'chat')
 const grade=line.grade?'<span data-grade="'+esc(line.grade)+'">'+esc(line.grade)+'</span>':''
 const cost=line.energy?'<span class="encCost" title="技力变化">'+icon('bolt')+signed(line.energy)+'</span>':''
 const text=show.description&&line.description?'<p>'+esc(line.description)+'</p>':''
 const change=line.change
 const bar=change?gauge(change.teacher?'老师精力':line.meter,change.before,change.after,change.max,change.teacher):''
 const effects=line.effects.length?'<div class="encEffects">'+line.effects.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':''
 return '<div class="bubble encBubble"><div class="encCard"><span class="encArt">'+art+'</span><b>'+esc(line.title)+
  '</b>'+grade+(line.slow?'<small>低速</small>':'')+cost+'</div>'+text+effects+bar+'</div>'
}
export function actionFooter(line:Action,current?:ChallengeState){
 if(line.end){
  const special=line.end==='special'
  return '<div class="encEnd '+esc(line.end)+'"><b>'+icon(special?'star':line.end==='success'?'check':'pin')+
   endings[line.end]+(special?' · '+esc(line.title):'')+'</b><span>'+esc(line.result??'')+'</span></div>'
 }
 if(!show.summary||!current||current.end||current.bound.serial!==line.serial)return ''
 const teacher=current.units['p:teacher'],object=current.units.object
 return '<div class="encSummary"><span>老师精力 <b>'+teacher.hp+'/'+teacher.base.maxHP+
  '</b></span><span>'+esc(line.meter)+' <b>'+object.hp+'/'+object.base.maxHP+'</b></span></div>'
}
