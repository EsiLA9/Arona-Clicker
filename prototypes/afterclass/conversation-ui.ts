import {explain,validCheckOpponent,validCheckCard,validCheck} from './roaming-check'
import {growthSlot,validGrowthFeedback,type GrowthFeedback} from './roaming'
import {traitNames,rankOf,statGrades} from './translation'
import {objectFace,actionBubble,actionFooter,checkActionBubble,checkOpponentBubble,checkResultCard} from './challenge-view'
import {expression} from './expression'
import {passiveInput} from './passive'
import {units,names,topics,type ChoiceReceipt,type Msg,type World} from './engine'
import {prompt,candidates} from './stories'
import {avatar,item,icon as i} from './art'

const esc=(s:string)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const button=(a:string,html:string,cls:string,title='')=>`<button type="button" data-act="${esc(a)}" class="${cls}"${title?' aria-label="'+esc(title)+'" title="'+esc(title)+'"':''}>${html}</button>`
const speaker=(j:number)=>names[j]??(j===3?'老师':'现场')
const plain=(m:Msg|undefined)=>m?.kind===''||m?.kind==='passive'
/** Group presentation only: each line still occupies one addressable article. */
export function isContinuation(m:Msg,previous:Msg|undefined){
 return !m.emotion&&m.who>=0&&plain(m)&&plain(previous)&&previous?.who===m.who&&previous.encounterSide===m.encounterSide
}
export function growthSlots(filled:number,newFrom=filled){
 return '<span class="roamGrowth" title="成长 '+filled+' / '+growthSlot+'" aria-label="成长 '+filled+' / '+growthSlot+'">'+Array.from({length:growthSlot},(_,n)=>'<i'+(n<filled?' class="lit'+(n>=newFrom?' gained':'')+'"':'')+'></i>').join('')+'</span>'
}
function revealedGrowth(g:GrowthFeedback,done:number){
 const amount=Math.max(0,Math.min(g.amount,done)),total=g.before+amount
 const points=Math.min(g.points,Math.floor(total/growthSlot)),slot=total%growthSlot
 const value=g.valueBefore===undefined?undefined:g.valueBefore+points
 return {amount,points,slot,value,grade:value===undefined?undefined:statGrades[rankOf(value)],newFrom:points?0:g.before}
}
function growthValue(v:ReturnType<typeof revealedGrowth>){
 return v.value===undefined?'':'<span class="growthValue"><span class="traitTrack"><span style="width:'+Math.min(100,v.value/9)+'%"></span></span><strong>'+v.value+'</strong><b data-grade="'+v.grade+'">'+v.grade+'</b></span>'
}
function growthCard(g:GrowthFeedback,shown=g.amount){
 const v=revealedGrowth(g,shown)
 return '<div class="roamGrowthReceipt roamGain" data-stat="'+g.stat+'"><span class="traitChip">'+esc(traitNames[g.stat])+'</span><div class="roamGrowthBody">'+growthValue(v)+'<div class="roamGrowthChange"><span class="roamGrowthPair">'+growthSlots(g.before)+'<small>'+g.before+'/'+growthSlot+'</small></span>'+i('right')+'<span class="roamGrowthPair current">'+growthSlots(v.slot,v.newFrom)+'<small>'+v.slot+'/'+growthSlot+'</small></span></div></div><span class="roamGrowthDelta"><span>成长 +'+v.amount+'</span><b'+(v.points?'':' hidden')+'>属性 +'+v.points+'</b></span></div>'
}
function shownGrowth(w:World,m:Msg){
 const c=w.roam.session?.cue,g=m.roamGrowth
 return g&&c&&c.line===m.roamLine?Math.floor(g.amount*c.done/c.total):g?.amount
}
/** Kept flow DOM: each Click updates only the six cells and its current receipt. */
export function paintGrowthProgress(w:World,row:HTMLElement){
 const m=w.messages.find(x=>String(x.roamLine)===row.dataset.roamLine),g=m?.roamGrowth
 if(!m||!validGrowthFeedback(g))return
 const card=row.querySelector<HTMLElement>('.roamGrowthReceipt'),v=revealedGrowth(g,shownGrowth(w,m)??g.amount)
 if(!card)return
 const slot=card.querySelector<HTMLElement>('.current .roamGrowth')!,label=card.querySelector('.current small')!,delta=card.querySelector('.roamGrowthDelta span')!,points=card.querySelector<HTMLElement>('.roamGrowthDelta b')!
 slot.querySelectorAll('i').forEach((cell,j)=>{cell.classList.toggle('lit',j<v.slot);cell.classList.toggle('gained',j<v.slot&&j>=v.newFrom)})
 slot.title='成长 '+v.slot+' / '+growthSlot;slot.setAttribute('aria-label',slot.title);label.textContent=v.slot+'/'+growthSlot
 delta.textContent='成长 +'+v.amount;points.hidden=!v.points;points.textContent='属性 +'+v.points
 const value=card.querySelector('.growthValue strong'),grade=card.querySelector<HTMLElement>('.growthValue b'),track=card.querySelector<HTMLElement>('.growthValue .traitTrack span')
 if(value&&grade&&v.value!==undefined){value.textContent=String(v.value);grade.textContent=v.grade!;grade.dataset.grade=v.grade!;if(track)track.style.width=Math.min(100,v.value/9)+'%'}
}
/** Animate only an actual Click crossing a point/rank boundary, never a cold render. */
export function animateGrowthStep(w:World,previous:{line:number;done:number;total:number}|undefined){
 if(!previous||typeof matchMedia==='undefined'||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const m=w.messages.find(x=>x.roamLine===previous.line),g=m?.roamGrowth
 if(!m||!validGrowthFeedback(g))return
 const from=revealedGrowth(g,Math.floor(g.amount*previous.done/previous.total)),to=revealedGrowth(g,shownGrowth(w,m)??g.amount)
 if(to.points<=from.points)return
 const card=document.querySelector<HTMLElement>('#flow [data-roam-line="'+previous.line+'"] .roamGrowthReceipt')
 if(!card||typeof card.animate!=='function')return
 const rank=from.grade!==undefined&&to.grade!==from.grade
 const key=rank?'growth-grade-up':'growth-point-up'
 const glow=getComputedStyle(card).getPropertyValue('--glow').trim()||'#55bce6'
 const pulse=card.animate([{transform:'scale(1)',boxShadow:'0 0 0 0 '+glow},{transform:rank?'scale(1.075)':'scale(1.035)',boxShadow:'0 0 0 '+(rank?'9px':'4px')+' '+glow,offset:.35},{transform:'scale(1)',boxShadow:'0 0 0 0 transparent'}],{duration:rank?680:400,easing:'ease-out'})
 pulse.id=key
 // Let the just-completed six-slot row visibly fill before settling to the remainder.
 card.querySelectorAll<HTMLElement>('.current .roamGrowth i').forEach(cell=>cell.animate?.([{backgroundColor:'var(--glow)'},{backgroundColor:'var(--accent)',offset:.35},{backgroundColor:cell.classList.contains('lit')?'var(--accent)':'var(--tint)'}],{duration:rank?550:350,easing:'ease-out'}))
 const badge=card.querySelector<HTMLElement>(rank?'.growthValue b':'.growthValue strong')
 if(badge?.animate)badge.animate([{transform:'scale(1)'},{transform:rank?'scale(1.35)':'scale(1.16)',offset:.4},{transform:'scale(1)'}],{duration:rank?680:400,easing:'ease-out'})
}
export function renderMessage(m:Msg,index:number,all:Msg[],w:World,b:number){
 const j=m.who,checkOpponent=validCheckOpponent(m.checkOpponent)?m.checkOpponent:undefined,checkCard=validCheckCard(m.checkCard)?m.checkCard:undefined,check=validCheck(m.check)?m.check:undefined,action=m.interaction?.kind==='action'?m.interaction:undefined
 const side=checkOpponent?'enemy':checkCard?'team':action?(action.object?'enemy':'team'):m.encounterSide==='team'||m.encounterSide==='enemy'?m.encounterSide:undefined,me=j===3&&!side,continued=isContinuation(m,all[index-1])
 let html=''
 if(m.interaction?.kind==='action'&&m.interaction.end==='blocked'){
  html=actionFooter(m.interaction)
 }else if(m.kind==='roamReward'){
  html=validGrowthFeedback(m.roamGrowth)?growthCard(m.roamGrowth,shownGrowth(w,m)):'<div class="roamGain" data-stat="'+esc(String(m.roamStat??''))+'">'+i('star')+esc(m.text)+'</div>'
 }else if(m.kind==='roamDiscover'){
  html='<div class="walkDivider"><span>'+i('pin')+esc(m.text)+'</span></div>'
 }else if(m.kind==='roamPickup'||m.kind==='roamResult'||m.kind==='roamEcho'){
  html='<div class="walkOutcome">'+i(m.kind==='roamPickup'?'bag':m.kind==='roamEcho'?'book':'check')+'<span>'+(m.kind==='roamEcho'?'<small>后来</small>':m.kind==='roamPickup'?'<small>发现物品</small>':'')+esc(m.text)+'</span></div>'
 }else if(m.kind==='roamScene'){
  html='<div class="roamSceneMark">'+i('pin')+'<span><small>散步 · 抵达</small><b>'+esc(m.text)+'</b></span></div>'
 }else if(m.kind==='roamNarration'||m.kind==='roamTravel'){
  html='<div class="roamNarrationText">'+(m.kind==='roamTravel'?i('arrow'):'')+esc(m.text)+'</div>'
 }else if(m.kind==='roamCheck'){
  const tone=check?.mode==='silver'||m.text.endsWith('顺利')?'good':m.text.endsWith('失手')?'miss':'ordinary'
  html='<div class="roamCheckBadge '+tone+'"'+(check?' title="'+esc(explain(check,names))+'"':'')+'>'+i(tone==='good'?'check':tone==='miss'?'star':'bolt')+esc(m.text)+'</div>'
  if(check?.rankComparison&&check.mode==='normal')html='<div class="checkResultCard">'+html+checkResultCard(check,m.roamLine??index)+'</div>'
 }else if(m.kind==='roamTeam'){
  html='<div class="roamTeamNotice">'+i('chat')+esc(m.text)+'</div>'
 }else if(m.kind==='action'||m.kind==='area'||m.kind==='notice'||m.kind==='find'){
  html='<div class="notice">'+i(m.kind==='area'?'pin':m.kind==='action'?'star':m.kind==='find'?'bag':'check')+esc(m.text)+'</div>'
 }else if(m.kind==='summary'){
  html=button('summary',i('star')+esc(m.text)+i('right'),'slip')
 }else{
  let body='<div class="bubble'+(m.text.length>64?' long':'')+'">'+esc(m.text)+'</div>'
  if(m.kind==='aircheck')body='<div class="aircheck"><div><small>广播室试播</small><span class="recordSignal" aria-hidden="true">'+[5,9,14,8,17,12,6].map(h=>'<i style="height:'+h+'px"></i>').join('')+'</span>'+i('mic')+'</div><p>'+esc(m.text)+'</p>'+button('replay','重播台标 '+i('arrow'),'replay')+'</div>'
  if(m.kind==='task')body=button(w.step<0?'take':w.step<5?'resume':'record',item(b?4:3)+'<div><small>互动委托</small><b>'+esc(m.text)+'</b><span>'+(w.step<0?'点击接取':w.step<5?'进行中　'+w.step+' / 5':'已完成　5 / 5')+'</span></div>'+i('right'),'quest')
  if(m.kind==='photo')body='<div class="sticker tone'+j+'">'+avatar(j)+'<b>'+esc(m.text)+'</b><small>纪念贴纸</small></div>'
  if(m.kind==='clue')body=w.facts.includes('radio')?body:button('clue',i('book')+'<div><small>阿遥的值班手册</small><b>读一段给你听？</b></div>'+i('right'),'inviteCard')
  if(m.kind==='invite')body=button(w.chats[0].arrived?'arrived':'meetPreview',i('pin')+'<div><small>校门口 · '+(w.chats[0].arrived?'已赴约':'放学邀约')+'</small><b>'+esc(m.text)+'</b></div>'+i('right'),'inviteCard')
  if(m.kind==='response')body='<div class="quote">回复 · '+esc(all[2]?.text??'')+'</div>'+body
  if(m.kind==='choice')body+='<small class="choiceStatus">'+i(w.answer?'check':'chat')+(w.answer?'已回应':'尚未回应')+'</small>'
  if(m.kind==='sample')body+=button('sample',b?'查看电表':'看看成品','minor')
  if(checkOpponent)body=checkOpponentBubble(checkOpponent,m.text,m.roamLine??index)
   else if(checkCard)body=checkActionBubble(checkCard,m.text,m.roamLine??index)
  else if(action)body=actionBubble(action,j,m.roamLine??index)
  const object=action?.object?action:undefined
  html='<div class="msg '+(side?'encSpeech '+side+(continued?' continuation':''):me?'me':continued?'continuation':'')+'">'+(me?'':continued||j===3?'<span class="avatarSpace" aria-hidden="true"></span>':checkOpponent?'<span class="av checkOpponentFace">'+i('aim')+'</span>':object?'<span class="av">'+objectFace(object)+'</span>':button(w.contacts?'person'+j:'dm'+j,avatar(j)+expression(m.emotion),'av',speaker(j)))+'<div>'+(!me&&!continued&&m.kind!=='task'?'<strong>'+esc(checkOpponent?.name??object?.name??speaker(j))+'</strong>':'')+body+'</div></div>'
  if(action)html+=actionFooter(action)
 }
 if(m.choiceReceipt)html=renderChoiceReceipt(m.choiceReceipt)+html
 if(m.kind!=='roamReward'&&validGrowthFeedback(m.roamGrowth))html+=growthCard(m.roamGrowth,shownGrowth(w,m))
 return '<article '+(m.emotion?'data-mood="'+esc(m.emotion)+'" ':'')+(m.roamLine!==undefined?'data-roam-line="'+esc(String(m.roamLine))+'" ':'')+'data-idx="'+index+'" class="'+esc(m.kind)+(continued?' continued':'')+'"'+(m.who>=0?' aria-label="'+esc(speaker(j)+'：'+m.text)+'"':'')+'>'+html+'</article>'
}

function choices(title:string,options:string,used=false){
 return '<div class="flowChoice'+(used?' usedChoice':'')+'" '+(used?'':'data-flow-action ')+'aria-label="'+esc(title)+'"><span class="replyCaption">'+i('chat')+esc(title)+(used?'<small class="choiceUsed">已回应</small>':'')+'</span><div class="decisions">'+options+'</div></div>'
}
function renderChoiceReceipt(record:ChoiceReceipt){
 if(typeof record.title!=='string'||!Array.isArray(record.labels)||!record.labels.every(x=>typeof x==='string')||!Number.isInteger(record.selected)||record.selected<0||record.selected>=record.labels.length)return ''
 return choices(record.title,record.labels.map((label,j)=>{
  const reason=record.disabledReasons?.[j]
  return j!==record.selected&&typeof reason==='string'&&reason?lockedChoice(label,reason):'<button type="button" disabled class="responseBtn'+(j===record.selected?' chosen':'')+'">'+esc(label)+(j===record.selected?'<small class="roamDefault">已选</small>'+i('check'):i('right'))+'</button>'
 }).join(''),true)
}
/** Never render an actionable choice for an old, persisted message. */
export function renderStoryChoices(w:World){
 const p=prompt(w)
 return p?.beat.choices?choices('如何回答？',p.beat.choices.map((k,j)=>button('pick:'+p.token+':'+j,esc(k.label)+i('right'),'responseBtn')).join('')):''
}
function lockedChoice(label:string,reason:string){
 return '<button type="button" disabled class="responseBtn choiceLocked"><span>'+esc(label)+'<small>'+esc(reason)+'</small></span>'+i('lock')+'</button>'
}
export function renderRoamingChoices(token:string,options:readonly {label:string;disabledReason?:string}[],selected:number|null=0){
 let availableIndex=0
 return options.length?choices('接下来怎么做？',options.map(k=>{
  if(k.disabledReason)return lockedChoice(k.label,k.disabledReason)
  const j=availableIndex++
  return button('roam-choice:'+token+':'+j,esc(k.label)+(j===selected?'<small class="roamDefault">已选</small>':'')+i('right'),j===selected?'responseBtn chosen':'responseBtn')
 }).join('')):''
}
export function renderLegacyChoices(w:World){
 return w.area===0&&!w.work&&w.step===5&&!w.answer?choices('准备出发了吗？',button('later','稍后再去'+i('right'),'responseBtn')+button('go','现在出发'+i('right'),'responseBtn')):''
}
export function renderPrivateReplies(w:World,b:number){
 const c=w.chats[w.student]
 return c.reply<0?choices('如何回复？',topics[b][w.student].map((t,j)=>button('reply'+j,esc(t[0])+i('right'),'responseBtn')).join('')):''
}
export function renderWaiting(label='在会话中选择回答'){
 return '<span class="inputWait">'+i('chat')+esc(label)+'</span>'
}

type Mark='chat'|'radio'|'page'|'lamp'|'wire'|'finish'|'search'|'walk'|'help'
function actionMark(id:string,node:number):Mark{
 if(id==='live')return node===3?'finish':'radio'
 if(id==='signal')return 'radio'
 if(['proof','wind','stamp','label','returned'].includes(id))return 'page'
 if(id==='lamp')return 'lamp'
 if(id==='wire')return node===0?'wire':'finish'
 return 'finish'
}
function marks(total:number,done:number){
 return Array.from({length:total},(_,n)=>'<i'+(n<done?' class="lit"':'')+'></i>').join('')
}
const symbols:Record<Mark,string>={chat:'chat',radio:'mic',page:'book',lamp:'bolt',wire:'gear',finish:'check',search:'aim',walk:'plane',help:'people'}
export function renderStoryInput(w:World,b:number){
 const p=prompt(w)
 if(!p){
  const next=candidates(w,b)[0],input=passiveInput(w,b)
  return (next?button('begin',i('book')+'故事','secondary','听听「'+next.title+'」'):'')+
   clickControl('chatter',input.reward?units[b]+' +'+input.reward:'闲聊',input.verb,input.reward?'finish':'chat',input.total,input.done)
 }
 if(p.beat.choices)return renderWaiting()
 const mark=actionMark(p.t.id,p.s.node)
 return clickControl('press:'+p.token,names[p.t.who],p.beat.button??'继续',mark,p.s.total,p.s.done)
}
export type RoamClickAppearance={tone:string,detail:string,energy:{left:number,max:number}|null}
export function clickControl(act:string,actor:string,verb:string,mark:Mark,total=1,done=0,roam?:RoamClickAppearance){
 if(roam){
  const energy=roam.energy
  const body='<span class="roamVerb"><b class="storyVerb">'+esc(verb)+'</b></span><span class="roamClickAmounts"><span class="tally">'+(total===1?'':done+' / '+total)+'</span></span><span class="inputMeter" style="width:'+(done/total*100)+'%"></span><span class="sceneEnergy" role="img" aria-label="场景剩余精力" title="场景剩余精力"><i style="width:'+(energy?energy.left/energy.max*100:0)+'%"></i></span>'
  return button(act,body,'primary storyPress roamPress roamTone-'+roam.tone)
 }
 return button(act,'<span class="storyActor">'+i(symbols[mark])+'<small>'+esc(actor)+'</small></span><span class="storyVerb">'+esc(verb)+'</span><span class="storyCount"'+(total===1?' hidden':'')+'><span class="storyMarks '+mark+'" aria-hidden="true">'+marks(total,done)+'</span><b class="tally">'+done+' / '+total+'</b></span><span class="inputMeter" style="width:'+(done/total*100)+'%"></span>','primary storyPress'+(act==='chatter'?(mark==='finish'?' collecting':' storyBegin'):'') )
}
export function updateRoamInput(el:HTMLElement,act:string,done:number,total:number,energy:{left:number,max:number}|null){
 el.dataset.act=act;updateMeter(el,done,total)
 const meter=el.querySelector<HTMLElement>('.sceneEnergy>i')
 if(meter)meter.style.width=(energy?energy.left/energy.max*100:0)+'%'
}
export function updateStoryInput(el:HTMLElement,w:World){
 const p=prompt(w)
 if(!p||p.beat.choices||!p.beat.button)return
 el.dataset.act='press:'+p.token
 updateMeter(el,p.s.done,p.s.total)
}
export function updateMeter(el:HTMLElement,done:number,total:number){
 const tally=el.querySelector('.tally')
 if(tally)tally.textContent=done+' / '+total
 const meter=el.querySelector<HTMLElement>('.inputMeter')
 if(meter)meter.style.width=(done/total*100)+'%'
 el.querySelectorAll('.storyMarks>i').forEach((e,n)=>e.classList.toggle('lit',n<done))
}
export function renderSocialHero(b:number){
 // Never add an action to the banner. Only the parent-owned corner is interactive.
 return `<div class="banner socialBanner"><svg class="socialSketch" viewBox="0 0 320 136" aria-hidden="true">
 <g fill="#fff" opacity=".46"><path d="M168 124 246 5h26l-73 131Z"/><path d="m218 136 94-136h8v26l-74 110Z"/></g>
 <g transform="translate(248 83) rotate(-12)" stroke="#b94f78" stroke-width="1.8">
 <rect x="-40" y="-25" width="81" height="55" rx="7" fill="#ffeff6" stroke-opacity=".34"/>
 <path d="M-37-19 0 8 37-19M-36 25-12 1M36 25 12 1" fill="none" stroke-opacity=".5"/>
 <rect x="-9" y="-39" width="62" height="35" rx="8" fill="#fff9fc" stroke-opacity=".26"/>
 <path d="M4-20h34M4-13h19M2-4l0 12 14-12" fill="none" stroke-opacity=".42"/>
 </g><g fill="#dd6b95" opacity=".22"><circle cx="284" cy="32" r="2"/><path d="M193 27 198 32 193 37 188 32ZM302 112 307 117 302 122 297 117Z"/></g>
 </svg><small>放课联络簿　/　0${b+1}</small><h2>通讯录</h2></div>`
}