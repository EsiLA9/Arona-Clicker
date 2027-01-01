import {districtFor} from './area-districts'
import {walkBackdrop,paintFocus,animateRoamCompletion} from './roaming-stage'
import {currentCue} from './roaming-play'
import {encounterHeader} from './challenge-view'
import {attachAiming} from './aiming'
import {attachTripBuffHints} from './trip-buffs'
let detachAiming:(()=>void)|undefined,detachBuffHints:(()=>void)|undefined,clearRoundImpacts:(()=>void)|undefined,roundPlayback:(()=>void)|undefined
import {Trip,routeLength,showTripImpacts,actionImpacts,type TripImpact} from './trip'
import {playTripRound} from './trip-motion'
import {demoCarry,tripItems} from './trip-items'
import type {Skin} from './skins'
let trip:Trip|null=null
let cardMotion=true
const tripMotionKey='afterclass.trip-card-motion.v1'
try{cardMotion=localStorage.getItem(tripMotionKey)!=='off'}catch{}
let training=false
import {act,topics,roles,start,visit,park,restart,settle,estimate,restore,key,oldKey,status,rate,worlds,places,units,names,SCHALE,presentStudents} from './engine'
import {roamingNavigation,companionPanel,bagSheet,memorySheet,notesSheet,statusLine,renderRoamClick,roamClickView} from './roaming-ui'
import {separate,valid as roamValid} from './roaming-events'
import {playback,advanceRoamClick,playbackToken,setPlayback,profileRequest,roamProgress,playerChoices as roamChoices} from './roaming-play'
import {chatter,passiveInput,payout} from './passive'
import {begin,prompt,advance,active,candidates,tale} from './stories'
import { mountTraining } from './training'
import {spots,identify,offered} from './spots'
import {avatar,item,icon as i,skyline} from './art'
import {locationArt,facilityRow,protocolFeature,areaServices,facilityDetail,updateFacilityPrices} from './scene-ui'
import {renderMessage,renderStoryChoices,renderStoryInput,renderRoamingChoices,renderLegacyChoices,renderPrivateReplies,renderWaiting,updateStoryInput,updateMeter,updateRoamInput,renderSocialHero,animateGrowthStep} from './conversation-ui'
import {hudHTML,type HudView} from './game-hud'
import * as atlas from './atlas'
import {navigateWithRipple} from './ripple'
import {installHoldClick} from './hold-click'
import {installEncounterCardInspection} from './encounter-card-inspection'
import {paintPane,paintSurface,plannedTopology,region,topology,transition,type RegionPlan} from './view-topology'
const $=(id:string)=>document.getElementById(id)!
const esc=(s:string)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const num=(n:number)=>n.toLocaleString('en-US')
let g=start(),offline=false,broken=false,fromOld=false,star=false,modal='',scrollMiddle='',scrollLeft='',scrollRight=''
type Campus={b:number;pick:number;invite:boolean}
let campus:Campus|null=null
// A facility is a refinement of the current AreaHero, not a new game mode or a modal.
let facilityFocus:{line:number;area:number;id:string;scroll:number}|null=null
const paneScroll=new Map<string,number>()
const selectedFacility=()=>facilityFocus&&facilityFocus.line===g.line&&facilityFocus.area===W().area?identify(W(),B(),facilityFocus.id):undefined
let fromSocial:{line:number;campus:Campus|null;contacts:boolean;student:number;dialog:string}|null=null
try{const raw=localStorage.getItem(key),old=raw?null:localStorage.getItem(oldKey);if(raw||old){g=restore((raw||old)!,!raw);fromOld=!raw}}catch(e){if(e instanceof DOMException)offline=true;else broken=true}
const B=()=>{if(g.line===null)throw Error('当前没有活动世界');return g.line}
const W=()=>g.w[B()]
const btn=(a:string,t:string,c='',title='')=>`<button type="button" data-act="${a}" class="${c}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${t}</button>`
const primary=(a:string,t:string)=>btn(a,t+i('arrow'),'primary')
let timer=0
function say(t:string){if(!t)return;$('toast').textContent=t;$('toast').className='show';clearTimeout(timer);timer=window.setTimeout(()=>$('toast').className='',2200)}
function save(){if(!offline&&!broken)try{localStorage.setItem(key,JSON.stringify(g))}catch{offline=true;say('存储不可用：本次仅在当前页面保留')}}
function stream(){if(trip)return trip;const w=W();return w.contacts?w.chats[w.student]:w}
function hero(){
 const w=W(),count=w.chats.reduce((v,c)=>v+c.unread,0)
 const social=w.contacts&&!campus,label=social?'返回区域':'通讯录'
 const roaming=w.area===SCHALE&&w.roam.session
 const title=roaming?(roaming.scene?.name??'夏莱漫游'):places[w.area]
 const base=locationArt(B(),w.area)+'<small>'+(roaming?'夏莱　/　'+esc(roaming.profile):worlds[B()]+'　/　0'+(B()+1))+'</small>'
 return '<div class="heroWrap">'+(social?renderSocialHero(B()):
 btn('detail',base+'<h2>'+esc(title)+i('right')+'</h2>','banner','区域详情'))+
 btn('switch',i(social?'back':'people')+label+(!social&&count?'<b>'+count+'</b>':''),'corner',label)+'</div>'
}
const bio=[
 ['会在校样背面画猫，擅长发现倒着装订的末页。','值班本记得比谁都仔细，尤其是每盏灯熄灭的时间。'],
 ['总在校门口等最后一位同学。风大时请帮她按住帽子。','手表慢了两分钟，照样每天第一个到校。'],
 ['能把十秒钟的广播说成只给一个人的晚安。','停课也会来试音，听众有时只有操场的回声。']
]
function roster(){
 const w=W()
 return `<aside class="panel left">${hero()}<div class="side roster"><h3>我的联系人　03</h3>
 ${w.chats.map((c,j)=>btn('dm'+j,avatar(j)+'<div><b>'+names[j]+'</b><small>'+esc(c.messages[c.messages.length-1].text)+'</small></div>'+(c.unread?'<em>'+c.unread+'</em>':''),'contact '+(j===w.student?'active':''))).join('')}
 <div class="letters">${i('mail')}<strong>放学后的约定</strong><p>${w.chats[0].arrived?'已经和阿遥在校门口碰面了。':w.invited?'阿遥正在校门口等你。':'广播室有些事，走廊里的阿遥比谁都清楚。'}</p>${w.invited&&!w.chats[0].arrived?btn('dm0','查看来信'+i('right')):''}</div></div></aside>`
}
function profile(){
 const b=B(),w=W(),n=w.student,c=w.chats[n],v=Number(c.reply>=0)+Number(c.photo===3)+Number((n===0&&w.trained)||w.facts.includes('bond:'+n))
 return `<aside class="right panel dossier tone${n}"><div class="portrait">${skyline}<small>学生档案　/　0${n+1}</small>${avatar(n)}<b>${names[n]}</b><span>${!n&&b?'电台值守':roles[n]}</span></div>
 <div class="facts">${btn('attributes',i('star')+'学生培养','secondary')}<h3>学生档案</h3><p>${bio[n][b]}</p>
 <dl><dt>所属世界</dt><dd>${worlds[b]}</dd><dt>常去地点</dt><dd>${places[n===1?1:0]}</dd>
 <dt>默契</dt><dd class="bond">${'♥'.repeat(v)+'♡'.repeat(3-v)}</dd></dl>
 <h3>相处记录</h3>${c.photo===3?'<small class="collected">'+i('star')+' 已收录纪念贴纸</small>':''}<p>${c.reply<0?'她在等你的回复。':topics[b][n][c.reply][1]}</p>
 ${n===0?btn('person0',i('people')+(w.member?'社员培养':'查看入社条件'),'secondary'):btn('route'+(n===1?1:0),i('pin')+'查看常去地点','secondary')}
 </div></aside>`
}
function personal(){
 const w=W(),n=w.student,c=w.chats[n]
 const photo=c.photo<3?btn('photo',i('star')+['拍张纪念贴纸','摆好姿势','按下快门'][c.photo],'secondary'):''
 const replies=c.reply<0?renderWaiting('在会话中选择回复'):photo+(n===0&&w.invited&&!c.arrived?primary('meetPreview','查看赴约地点'):btn('switch',i('back')+'返回','secondary'))
 return `<section class="chat panel private tone${n}"><div class="chatTitle">${i('mail')}<b>${names[n]}</b><span>个人聊天空间</span>${btn('history',i('list'),'','会话记录')}</div>
 <div id="flow" role="log">${c.messages.map((m,j)=>renderMessage(m,j,c.messages,w,B())).join('')+renderPrivateReplies(w,B())}</div><div id="unread"></div><div class="actions">${replies}</div></section>`
}
function left(){
 const w=W(),b=B()
 return `<aside class="left panel">
 ${hero()}
 <div class="side"><h3>当前区域</h3>
 ${places.map((n,j)=>btn('area'+j,i(districtFor(j)?.icon??(j===SCHALE?'book':j?'gate':'mic'))+n+(j===w.area?'<em>当前</em>':i('right')),'area '+(j===w.area?'active':''))).join('')}
 <h3>附近学生 <small>${String(w.area===SCHALE?(w.roam.session?.companions.length??0):presentStudents(w.area).length).padStart(2,'0')}</small></h3>
 ${(w.area===SCHALE?w.roam.session?.companions??[]:presentStudents(w.area)).map(j=>btn('dm'+j,avatar(j)+names[j]+'<u></u>'+i('right'),'person')).join('')}
 <div class="todo"><h3>待办事项</h3>
 ${btn('task',i('mail')+(w.step===5?'委托记录':b?'线路检查':'放学后的校样')+i('right'))}
 ${btn('area1',i(w.posted?'check':'pin')+(w.posted?'已完成交付':b?'点亮公告牌':'送出 20 份校刊'))}</div>
 </div></aside>`
}
const jobName=()=>B()?'线路检查':'放学后的校样'
const roamControls=(w:ReturnType<typeof W>)=>{
 const s=w.roam.session;if(!s)return primary('roam-start','开始夏莱散步')
 const end=btn('roam-end',districtFor(w.roam.returnArea??-1)?'返回'+districtFor(w.roam.returnArea!)!.name:'结束散步','secondary')
 if(s.action&&!roamValid(w.roam,s.action))return btn('roam-cancel-action','取消失效的经历','secondary')+end
 return renderRoamClick(w)+end
}
function actionRow(){
 const w=W(),story=w.work||w.area===1||!!districtFor(w.area)
 if(w.area===SCHALE)return '<div class="actions">'+roamControls(w)+'</div>'
 return '<div class="actions">'+(w.area===0&&(story||w.step!==5||!w.answer)?btn('toggle',i(story?'mail':'chat')+(story?'委托':'区域闲聊'),'secondary'):'')+
 (story?renderStoryInput(w,B()):w.step===5&&!w.answer?renderWaiting():w.step===5?primary('toggle','回到区域闲聊'):primary(w.step<0?'take':'job:'+w.step,status(w,B())))+'</div>'
}
function chat(){
 const messages=stream().messages,w=W()
 const header=!trip&&w.area===SCHALE&&w.roam.session?.action?.challenge
   ?encounterHeader(w,btn('history',i('list'),'','会话记录')):'<div class="chatTitle">'+i('chat')+'<b>'+(trip?.scene.name??places[W().area])+'</b><span>'+(trip&&!trip.end&&!trip.resolved?'第 '+trip.round+' 轮 · '+(trip.fastestEnemy?'敌速 '+trip.threshold:'自由行动'):trip?'废墟调查':W().area===SCHALE?(W().roam.session?.scene?.name??'放课散步'):'区域会话')+'</span>'+btn('history',i('list'),'','会话记录')+'</div>'
 return '<section class="chat panel">'+header+'<div id="flow" role="log" '+(!trip&&w.area===SCHALE?walkBackdrop(w):'')+'>'+messages.map((m,j,all)=>renderMessage(m,j,all,W(),B())).join('')+(trip?'':W().area===SCHALE?renderRoamingChoices(playbackToken(W()),roamChoices(W()),currentCue(w)?.selected??null):(W().work||W().area===1||!!districtFor(W().area))?renderStoryChoices(W()):renderLegacyChoices(W()))+'</div><div id="unread"></div>'+(trip?'<div class="actions">'+trip.input()+'</div>':actionRow())+'</section>'}
const about=(b:number,j:number)=>districtFor(j)?.description[b]??(j===SCHALE?'老师在夏莱值班。出了办公室，还能听到公园的风。':[  ['校样在窗台上一张张晾干。隔壁的广播还没有散场。','校刊从这里送出去。风每翻一页，千禾就得追上一步。'],['校园停课，广播室留下了一盏值班灯。','站牌那头还有人等车，停课通知需要一点电。'] ][b][j])
function right(){
 const b=B(),w=W();if(w.area===SCHALE)return companionPanel(w)
 return '<aside class="right panel"><div class="tabs">'+btn('fac','设施',w.tab?'':'on')+btn('enh','强化',w.tab?'on':'')+'</div><div class="economy"><div class="count">'+i(b?'bolt':'paper')+units[b]+'库存</div><div class="numbers"><b id="total"></b><strong id="ps"></strong></div></div>'+
 (w.tab?protocolFeature(w,b):
  (spots(w,b).some(s=>s.index!==undefined)?'<div class="batch">购买数量 '+[1,10,0].map(n=>btn('batch'+n,n?'×'+n:'MAX','slantButton '+(w.batch===n?'on':''))).join('')+'</div>':'')+spots(w,b).map(s=>facilityRow(s,b,w,selectedFacility()?.id===s.id)).join(''))+
 '<div class="goal"><b>'+i('pin')+(b?'校门口 · 恢复供电':'校门口 · 校刊交付')+'</b><span id="progress"></span><progress max="20" id="bar"></progress>'+btn(w.posted?'person0':w.area===1?'post':'area1',w.posted?'查看社员':w.area===1?'确认交付　−20':'前往校门口'+i('arrow'),'slantButton')+'</div></aside>'
}
function areaSpace(){
 const w=W(),b=B(),p=active(w),t=p?tale(p.id):candidates(w,b)[0],here=spots(w,b),s=selectedFacility()
 return '<section class="panel space" data-middle="area"><div id="areaScroll"><div class="areaMast">'+locationArt(b,w.area)+'<div class="areaMastTools">'+(s?btn('facilityBack',i('back')+'返回','slantButton'):btn('detail',i('back')+'回聊天','slantButton'))+btn('localmap',i('pin')+'校园地图','slantButton')+'</div><small>'+worlds[b]+'　/　区域手册</small><h2>'+places[w.area]+'</h2><p>'+about(b,w.area)+'</p></div>'+
 (s?'<div class="spaceBody">'+facilityDetail(s,b,w.area)+'</div>':'<div class="spaceBody"><h3>这里可以做什么</h3><div class="quickServices">'+(w.area===SCHALE?'<p>'+esc(statusLine(w))+'</p>'+primary('roam-start',w.roam.session?'继续夏莱散步':'开始夏莱散步'):'')+areaServices(here,b,w.area)+'</div>'+
 (t?'<h3>'+(p?'未完的故事':'听见了什么')+'</h3>'+btn('begin','<span class="miniFace">'+avatar(t.who)+'</span><span><small>'+names[t.who]+'　·　'+(p?'接着上次':'区域日常')+'</small><b>'+t.title+'</b><span>'+t.tease+'</span></span>'+i('right'),'vignette'):(w.area===SCHALE?'<p class="quiet">放课后可以在这里散步，看看走廊、公园和校园周边。需要你决定的事情，会停下来等你。</p>':'<p class="quiet">窗外的风还在吹。这里暂时没有新的事。</p>'))+
 '<h3>在场的人</h3><div class="attend">'+presentStudents(w.area).map(k=>btn('dm'+k,avatar(k)+'<span>'+names[k]+'<small>'+['在校对便笺','正在值班','在听回声'][k]+'</small></span>')).join('')+'</div><details><summary>看看周围</summary><p>'+about(b,w.area)+'</p></details>'+
 (districtFor(w.area)?btn('svc:'+b+':'+w.area+':district-desk:dailyChat',i('chat')+'在'+places[w.area]+'待一会儿','minor'):t?btn('begin',i('chat')+'在'+places[w.area]+'待一会儿','minor'):'')+'</div>')+'</div></section>'
}
function localHere(j:number){return W().area===j}
function campusCenter(){const w=W(),c=campus!
 return '<section class="panel mapSpace"><div class="chatTitle">'+i('pin')+'<b>校园地图</b><span>'+worlds[B()]+'</span>'+btn('cancelMap',i('back')+'返回')+'</div><div class="campusCanvas"><div class="mapCaption"><small>校园交通　/　0'+(B()+1)+'</small><h2>放学路线</h2></div><svg viewBox="0 0 600 360" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 285L620 85M130 -20L295 390M340 390L545 -10" stroke="white" stroke-width="24" fill="none"/><path d="M108 130L312 100L486 108M108 130L108 260L300 252L498 260M312 100L300 252M486 108L498 260" stroke="#fff" stroke-width="12" fill="none"/><path d="M108 130L312 100L486 108M108 130L108 260L300 252L498 260M312 100L300 252M486 108L498 260" stroke="#3184cb" stroke-width="4" stroke-dasharray="9 6" fill="none"/></svg><span class="corridor">◇ 连廊</span>'+places.map((n,j)=>btn('route'+j,i(districtFor(j)?.icon??(j===SCHALE?'book':j?'gate':'mic'))+'<b>'+n+'</b><small>'+(j===w.area?'● 实际位置':'经连廊可达')+'</small>','mapStop pos'+j+(c.pick===j?' picked':'')+(localHere(j)?' isCurrent':''))).join('')+'<div class="mapLegend">● 所在地　◎ 正在查看</div></div></section>'
}
function campusRight(){const w=W(),b=B(),c=campus!,j=c.pick,local=j===w.area
 return '<aside class="panel right mapFacts"><small>地点预览　/　0'+(j+1)+'</small><h2>'+places[j]+'</h2><strong>'+i(local?'aim':'pin')+(local?'当前所在地':'可达 · 经过连廊')+'</strong><p>'+about(b,j)+'</p><h3>到场服务</h3>'+spots(w,b,j).filter(s=>s.services.length).map(s=>'<div class="mapSpot">'+i(s.icon)+'<span><b>'+s.name+'</b><small>'+s.services.map(k=>k.label).join(' · ')+'</small></span></div>').join('')+(j===1?'<p class="quiet">'+(w.protocol?'远程联络已接通。':'远程撤离：需先取得远程联络协议。')+'</p>':'')+'<div class="mapAction">'+(c.invite&&j===1&&w.invited&&!w.chats[0].arrived?primary('meet','确认赴约'):'')+(c.invite&&j===1&&w.invited&&!w.chats[0].arrived?btn(local?'localServices':'travel',local?'查看本地服务':'仅前往，不赴约','secondary'):primary(local?'localServices':'travel',local?'查看本地服务':'前往'+places[j]))+btn('cancelMap','取消预览','secondary')+'</div></aside>'}
function hudView():HudView{
 if(training)return {screen:'training',title:names[W().student]+' · 学生培养',sub:'学生档案',left:'hudBack',leftLabel:'返回通讯录',float:false,line:g.line,resource:units[B()],menu:[]}
 if(trip)return {screen:'trip',title:trip.title,sub:'废墟调查',left:'hudBack',leftLabel:'结束调查',float:false,line:g.line,resource:units[B()],menu:[],cardMotion}
 const running=g.line!==null,w=running?W():null,b=g.line??g.preview,isOverview=previewOnLine||(!running&&g.outside==='overview'),screen=star?'atlas':isOverview?'overview':!running?'lobby':campus?'campus':w!.contacts?'contacts':(w!.mode==='area'||selectedFacility())?'area':'chat'
 const title=screen==='atlas'?'世界星图':screen==='overview'?worlds[g.preview]:screen==='lobby'?'线外大厅':screen==='campus'?'校园地图':screen==='contacts'?'通讯录':screen==='area'?places[w!.area]:worlds[b]
 const left=star?'home':['chat','lobby'].includes(screen)?'atlas':'hudBack'
 const menu=running?(star?['store']:isOverview?['store','atlas']:['store','overview',...(screen==='chat'?[]:['atlas'])]):[...(!star&&screen!=='lobby'?['atlas']:[]),...(g.link?['ledger']:[])]
 return {screen,title,sub:screen==='atlas'?'基建星图':screen==='lobby'?'放课联络台':screen==='contacts'?'学生联络':screen==='overview'?'世界记录　0'+(g.preview+1):'世界线　0'+(b+1),left,leftLabel:left==='atlas'?'世界星图':'返回上一处',float:star||isOverview||!running,line:g.line,resource:units[b],menu}
}
let lastHud=''
function setMenu(on:boolean,focus=false){const m=$('hudMenu'),t=document.querySelector<HTMLButtonElement>('.menuDock [data-act=menu]');if(!m||!t)return;m.hidden=!on;t.setAttribute('aria-expanded',String(on));if(focus)(on?m.querySelector('button'):t)?.focus()}
function renderHud(){const app=$('app'),v=hudView(),s=JSON.stringify(v)
 if(!document.getElementById('playSurface'))app.innerHTML='<div id="playSurface"></div>'
 if(s!==lastHud){const h=app.querySelector('header.gameHud');if(h)h.outerHTML=hudHTML(v);else app.insertAdjacentHTML('afterbegin',hudHTML(v));lastHud=s}
 app.dataset.scene=v.screen
}
let previewOnLine=false
function overview(){const b=g.preview,w=g.w[b],sessions=w.sessions.filter(s=>s!==null)
 return '<section class="outsideOverview"><div class="overviewArt">'+skyline+'<small>世界线　/　0'+(b+1)+'</small><h1>'+worlds[b]+'</h1><p>'+places[w.area]+'　·　'+(g.line===b?'正在游玩':w.started?'本轮已停放':'尚未开始')+'</p></div><div class="overviewBody"><div class="recordHead"><b>'+i('book')+' 本轮记录</b><span>地点和未完的对话会留下</span></div><div class="recordGrid"><div><small>生产设施</small><b>'+w.machines.reduce((a,n)=>a+n,0)+' 台 · '+rate(w)+'/s</b></div><div><small>学生</small><b>'+names[w.student]+(w.member?' · 阿遥已入社':' · 最近会话')+'</b></div><div><small>未完故事</small><b>'+ (sessions.map(s=>tale(s.id).title+' '+s.done+'/'+s.total).join('、')||'暂无')+'</b></div><div><small>预计停放收益</small><b id="estimate"></b></div></div><div class="outsideActions">'+primary('resumeWorld',g.line===b?'回到游戏':w.started?'继续本轮':'进入世界线')+btn('atlas',i('graph')+'世界星图','secondary')+(g.line===null?btn('lobby','去线外大厅','secondary')+btn('restart','彻底重开本轮','plain'):'')+'</div></div></section>'
}
function bulletin(){const b=g.recent[0]??0,w=g.w[b],p=w.sessions.find(x=>x!==null)
 return '<div class="bulletin"><span>'+i('mail')+'</span><div><small>全局消息 · 放学联络台</small><p>'+ (g.summary?'两边都传来了签收的消息。世界不同，校门口的灯还是亮了。':g.link?'共用联络簿已开启。两条线的待办，现在可以一起查阅。':p?names[tale(p.id).who]+'替你把位置留好了。回到「'+worlds[b]+'」，还从刚才那句话继续。':'值班记录已收好。离开期间，不会有人替你选择下一句回答。')+'</p></div></div>'}
function lobby(){return '<div class="layout lobby"><aside class="left panel"><div class="banner">'+skyline+'<small>放课联络台</small><h2>线外大厅</h2></div><div class="side"><h3>最近的世界</h3>'+g.recent.map(b=>btn('preview:'+b,i('book')+worlds[b]+i('right'),'area')).join('')+'</div></aside><section class="panel lobbyMiddle"><small>世界线之间</small><h1>下一站，去哪儿？</h1><p>没有活动世界线。你留下的事，回来时再继续。</p>'+bulletin()+'<h3>可以继续</h3>'+g.recent.map(b=>btn('preview:'+b,i('mail')+'<span><b>'+worlds[b]+'</b><small>'+places[g.w[b].area]+'　·　'+(g.w[b].sessions.some(s=>s)?'还有没说完的话':'看看本轮记录')+'</small></span>'+i('right'),'vignette')).join('')+'</section><aside class="right panel globalServices"><h3>全局服务</h3>'+btn('atlas',i('graph')+'世界星图','secondary')+(g.link?btn('ledger',i('book')+'共用联络簿','secondary'):'<p>完成一次交付后，可在星图开启共用联络簿。</p>')+'</aside></div>'}
const outside=()=>star||g.line===null||previewOnLine
function update(){if($('estimate'))$('estimate').textContent=(g.line===g.preview?'游玩中':'约 '+num(estimate(g.w[g.preview]))+' '+units[g.preview])
 if(g.line===null)return
 const w=W();if($('stock'))$('stock').textContent=num(w.stock);if($('stampTotal'))$('stampTotal').textContent=num(w.coins)
 if($('total')){$('total').textContent=num(w.stock);$('ps').textContent='+'+rate(w)+' /s';$('progress').textContent=w.posted?'已签收':Math.min(20,w.stock)+' / 20';($('bar') as HTMLProgressElement).value=w.posted?20:w.stock}
 updateFacilityPrices(document,w,B())
}
function anchor(){const f=$('flow');if(!f||g.line===null||outside()||campus)return;const w=stream()
 if(f.scrollTop+f.clientHeight>=f.scrollHeight-5){w.anchor=-1;w.unread=0}else{const rows=Array.from(f.querySelectorAll<HTMLElement>('article[data-idx]'));const row=rows.find(e=>e.offsetTop+e.clientHeight>f.scrollTop)??rows.at(-1);if(row){w.anchor=Number(row.dataset.idx);w.offset=f.scrollTop-row.offsetTop}}
 if($('unread'))$('unread').innerHTML=w.anchor<0?'':btn('latest',(w.unread?'下方 '+w.unread+' 条':'回到最新')+i('down'))
}
function remember(){
 if(outside())return
 anchor();const w=W(),scroll=$('areaScroll')
 if(scroll){if(selectedFacility()&&facilityFocus)facilityFocus.scroll=scroll.scrollTop;else w.areaScroll=scroll.scrollTop}
 const left=document.querySelector<HTMLElement>('[data-pane=left]'),right=document.querySelector<HTMLElement>('[data-pane=right]')
 if(left?.dataset.viewContext)paneScroll.set(left.dataset.viewContext,left.querySelector('.side')?.scrollTop??0)
 if(right?.dataset.viewContext)paneScroll.set(right.dataset.viewContext,right.scrollTop)
 if(!campus&&!w.contacts){w.leftScroll=left?.querySelector('.side')?.scrollTop??0;w.rightScroll=right?.scrollTop??0}
}
/** Explicit local view hierarchy. The three frames are stable inside the play
 * scene; their child identities describe what survives the next scene.
 * A future ripple may read the transition event without owning navigation. */
let previousContext=''
function render(){
 roundPlayback?.();roundPlayback=undefined
 detachAiming?.();detachAiming=undefined
 detachBuffHints?.();detachBuffHints=undefined
 clearRoundImpacts?.();clearRoundImpacts=undefined
 if(!$('playSurface'))$('app').innerHTML='<div id="playSurface"></div>'
 const surface=$('playSurface'),before=topology(surface),oldContext=previousContext
 const planTransition=(context:string,next:RegionPlan)=>{
  const regions=transition(before,plannedTopology(next)),detail={from:oldContext,to:context,regions}
  const changed=oldContext!==context||regions.some(r=>r.kind!=='keep')
  if(changed)surface.dispatchEvent(new CustomEvent('afterclass:before-transition',{bubbles:true,detail}))
  return ()=>{previousContext=context;if(changed)surface.dispatchEvent(new CustomEvent('afterclass:transition',{bubbles:true,detail}))}
 }
 if(training){
  const context='training:'+B()+':'+W().student
  const publish=planTransition(context,region('space',context))
  renderHud()
  if(paintSurface(surface,'<div class="training"></div>',context)){
   mountTraining(surface.firstElementChild as HTMLElement,B(),W().student,esc)
  }
  scrollLeft=scrollMiddle=scrollRight=''
  publish();return
 }
 if(outside()){
  const context=star?'atlas:'+(atlas.inSubmap()?'local':'world'):g.line===null&&g.outside==='lobby'?'lobby':'overview:'+g.preview
  const publish=planTransition(context,region('space',context));document.body.classList.toggle('b',g.line===1);renderHud();const changed=paintSurface(surface,star?atlas.mapView(g):context==='lobby'?lobby():overview(),context)
  scrollLeft=scrollMiddle=scrollRight='';if(star&&changed)atlas.wireMap();update();publish();return
 }
 const w=W(),b=B(),social=w.contacts&&!campus,s=selectedFacility(),inArea=!trip&&!campus&&!social&&(w.mode==='area'||!!s)
 const world='world:'+b,zone=world+':area:'+w.area,student=world+':student:'+w.student
 const roamPane=!trip&&!campus&&!social&&w.area===SCHALE
 const l=trip?trip.left():social?roster():roamPane?roamingNavigation(w,hero()):left(),m=campus?campusCenter():social?personal():inArea?areaSpace():chat(),r=trip?trip.right():campus?campusRight():social?profile():right()
 const lc=trip?world+':team':social?world+':roster':zone+(roamPane?':roam-navigation':':navigation'),mc=trip?world+':ruins':campus?world+':campus':social?student+':chat':inArea?zone+(s?':facility:'+s.id:':guide'):zone+':chat',rc=trip?world+':objects:'+trip.index:campus?world+':map:'+campus.pick:social?student+':profile':zone+(w.tab?':enhancements':':facilities')
 const lp=[region('hero',lc),region('navigation',lc,roamPane?[region('roam-profiles',lc),region('roam-routes',lc),region('roam-team',lc),region('roam-tools',lc)]:undefined)]
 const mp=campus?[region('title',mc),region('map',mc)]:inArea?[region('area-scroll',zone,[region('mast',zone),region('body',mc)])]:[region('title',mc),region('flow',mc,!trip&&!social&&w.area===SCHALE?[...w.messages.map((m,i)=>region(m.roamLine===undefined?'earlier:'+i:'walk:'+m.roamLine,mc)),...(roamChoices(w).length?[region('choice',playbackToken(w))]:[])]:undefined),region('unread',mc),region('actions',mc)]
 const rp:RegionPlan[]=trip?[region('heading',rc),region('objects',rc)]:campus?[region('map-kicker',rc),region('map-title',rc),region('map-status',rc),region('map-about',rc),region('map-services-title',rc),...spots(w,b,campus.pick).filter(s=>s.services.length).map(s=>region('map-service:'+s.id,rc)),...(campus.pick===1?[region('map-note',rc)]:[]),region('map-actions',rc)]:social?[region('portrait',rc),region('facts',rc)]:w.area===SCHALE?[region('roam-heading',zone),region('roam-stats',zone),region('roam-bag',zone),region('roam-notes',zone)]:[region('tabs',world),region('economy',world),...(w.tab?[region('enhancement',rc)]:[...(spots(w,b).some(s=>s.index!==undefined)?[region('batch',zone)]:[]),...spots(w,b).map(s=>region('facility:'+s.id,zone+':'+s.id))]),region('goal',world,[region('goal-title',world),region('goal-count',world),region('goal-meter',world),region('goal-action',world+':'+(w.posted?'person0':w.area===1?'post':'area1'))])]
 const publish=planTransition(mc,region('space','play',[region('left','left',lp),region('center','center',mp),region('right','right',rp)]));document.body.classList.toggle('b',g.line===1);renderHud()
 if(!surface.querySelector('.layout:not(.lobby):not(.trainingGrid)')){surface.innerHTML='<div class="layout" data-view-slot="space" data-view-key="play"><aside></aside><section></section><aside></aside></div>';scrollLeft=scrollMiddle=scrollRight=''}
 const layout=surface.querySelector('.layout')!,newMiddle=m!==scrollMiddle||layout.children[1].getAttribute('data-view-context')!==mc
 if(l!==scrollLeft||layout.children[0].getAttribute('data-view-context')!==lc){
  paintPane(layout.children[0],l,'left',lc,lp);scrollLeft=l
  const side=layout.querySelector<HTMLElement>('.side');if(side)side.scrollTop=paneScroll.get(lc)??(social||trip?0:w.leftScroll)
 }
 if(newMiddle){paintPane(layout.children[1],m,'center',mc,mp);scrollMiddle=m}
 if(!trip&&!campus&&!social&&!inArea&&w.area===SCHALE)paintFocus(w)
 if(r!==scrollRight||layout.children[2].getAttribute('data-view-context')!==rc){
  paintPane(layout.children[2],r,'right',rc,rp);scrollRight=r
  ;(layout.children[2] as HTMLElement).scrollTop=paneScroll.get(rc)??(!social&&!campus?w.rightScroll:0)
 }
 if(newMiddle&&$('areaScroll'))$('areaScroll').scrollTop=s&&facilityFocus?facilityFocus.scroll:w.areaScroll
 const f=$('flow');if(newMiddle&&f){const v=stream();f.scrollTop=v.anchor<0?f.scrollHeight:(f.querySelector<HTMLElement>('article[data-idx="'+v.anchor+'"]')?.offsetTop||0)+v.offset;f.onscroll=()=>{if(f===$('flow')){anchor();save()}};anchor()}
 const run=trip
 if(run){
   detachBuffHints=attachTripBuffHints(layout as HTMLElement)
   const picker=layout.querySelector<HTMLSelectElement>('.skinSelect')!
   picker.onchange=()=>{
     if(trip!==run||roundPlayback)return
     run.skin=picker.value as Skin
     const sides=Array.from(layout.querySelectorAll<HTMLElement>('.expedition .side'))
     const offsets=sides.map(s=>s.scrollTop)
     render()
     layout.querySelectorAll<HTMLElement>('.expedition .side').forEach((s,i)=>s.scrollTop=offsets[i])
   }
 }
 const handToken=run?.token
 if(run&&!run.resolved&&!run.end)detachAiming=attachAiming(layout as HTMLElement,run.mounted,(id,target)=>{
   if(run!==trip||modal||roundPlayback||run.token!==handToken)return false
   advanceTrip(run,{id,target,token:handToken})
 },(id,expanded)=>run.cardContent(id,expanded),{
   element:layout.querySelector<HTMLElement>('.storyPress')!,
   accept:id=>!modal&&run.canSwap(id),
   drop:id=>{if(run===trip&&!modal&&run.canSwap(id))open('swap:'+id)}
 })
 update();publish()
}
let dialogTrigger=''
function close(restoreFocus=false){
 const was=modal;modal='';$('overlay').innerHTML=''
 if(restoreFocus&&was&&dialogTrigger){
  const es=Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-act]'));const t=es.find(el=>el.dataset.act===dialogTrigger&&el.offsetWidth>0)??es.find(el=>el.dataset.act==='menu');t?.focus({preventScroll:true})
 }
 if(was)dialogTrigger=''
}
let cancelRoamFor=''
function open(id:string){if(!modal){const t=document.activeElement as HTMLElement;dialogTrigger=t?.closest<HTMLElement>('[data-act]')?.dataset.act??''}modal=id;let title='',body=''
 if(id==='roam-memories'){title='漫游足迹';body=memorySheet(W())}
 else if(id==='roam-bag'){title='老师的随身物品';body=bagSheet(W())}
 else if(id==='roam-notes'){title='散步 · 现场笔记';body=notesSheet(W())}
 else if(id==='roam-leave'){title='这段对话还没有回答';body='<p>现在离开会取消这次选择，不获得奖励。已经发生的经历会保留。</p>'+btn('cancel','留在这里','secondary')+primary('confirmRoamLeave','放弃这次选择并离开')}
 else if(id==='trip-items'&&trip){
   title='调查持有物 · '+trip.itemCount+' 件'
   body=trip.inventoryTray()
 }
 else if(id.startsWith('swap:')&&trip){
   const slot=id.slice(5)
   const owner=trip.mounted.find(c=>c.id===slot)!.owner
   title=trip.entities.get(owner)+' · 更换普通牌'
   body=trip.swapTray(slot)
 }
 else if(id==='ruins'){
   title='废墟调查 · 选择同行学生'
   body='<p>选择 1 至 3 人，沿途经过'+routeLength+'处地点。离开或刷新将结束本次调查。</p>'+names.map((name,j)=>'<label class="tripInvite"><input type="checkbox" checked value="'+j+'">'+avatar(j)+name+'</label>').join('')+'<label class="tripSupplies"><input type="checkbox" data-trip-carry checked><span>'+i('bag')+'携带补给 <small>'+demoCarry.map(({id,count})=>tripItems[id].name+' ×'+count).join('、')+'</small></span></label>'+primary('depart','出发')
 }

 else if(id==='restart'){const b=g.preview;title='彻底重开「'+worlds[b]+'」？';body='<p>只清除这条线的本轮库存、设备、人物和故事记录。不自动进入，也不改变另一条线或已经开启的全局联络簿。</p>'+btn('cancel','保留本轮','secondary')+primary('confirmRestart:'+b,'确认重开这一轮')}
 else if(id==='broken'){title='无法读取试玩记录';body='<p>原记录不会被覆盖。你可以暂时用一份空白进度试玩。</p>'+primary('temp','保留原档，仅本页试玩')}
 else if(id==='ledger'){title='共用联络簿';body=g.w.map((w,b)=>'<h3>'+worlds[b]+'</h3><p>'+places[w.area]+'　·　'+(w.posted?'已完成交付':'还有一次校门口交付')+'</p>').join('')}
 else{const w=W(),b=B(),gift=b?'值班本':'校样'
 if(id==='stamps'){title='社章';body='<div class="profile">'+i('coin')+'<b>持有 '+w.coins+' 枚</b></div><p>在校门口完成交付可获得社章。邀请阿遥入社，或到小卖部换取练习用品时使用。</p>'+btn('person0','查看阿遥','secondary')}
 else if(id.startsWith('person')){const j=Number(id.slice(-1));title=names[j];body='<div class="profile">'+avatar(j)+'<p>'+bio[j][b]+'</p></div>';if(j===0)body+='<p>社章 '+w.coins+'　·　熟练度 '+Number(w.trained)+'</p>'+(w.trained?'已完成练习':w.member?primary(w.item?'use':'store',w.item?'使用'+gift:'去小卖部'):w.coins?primary('join','邀请入社 · 1 社章'):'完成校门口交付可获得 3 枚社章。');if(!w.contacts)body+=primary('dm'+j,'发消息')}
 else if(['bag','store','use'].includes(id)){title=id==='bag'?'书包':id==='store'?'小卖部':'交给阿遥？';body='<div class="profile">'+item(3)+'<b>'+gift+'</b></div><p>持有 '+Number(w.item)+'　·　社章 '+w.coins+'</p>'+(w.trained?'今天的练习已经完成。':w.item?(w.member?primary(id==='use'?'train':'use',id==='use'?'确认练习':'使用'+gift):primary('person0','先邀请阿遥')):id==='store'?(w.coins?primary('shop','购买 · 1 社章'):'先去校门口完成交付。'):primary('store','去小卖部'))}
 else if(id==='record'){title=jobName();body='<p>'+status(w,b)+'　·　回看不会重放。</p>'}
 else if(id==='summary'){title='放学小结';body=g.w.map((x,j)=>'<h3>'+worlds[j]+'</h3><p>'+ (x.posted?'完成交付':'暂未交付')+' · 产量 '+rate(x)+'/s</p>').join('')}
 else if(id==='board'){title='值班签收单';body='<p>'+ (b?'站牌亮了，末班车还在。':'最后一份校刊已经送给风了。')+'</p>'}
 else if(id==='history'){title='会话记录';body=stream().messages.map((m,j)=>btn('jump'+j,(names[m.who]|| (m.who===3?'老师':'区域'))+'　'+esc(m.text),'history')).join('')}
 else{title=units[b]+'库存';body='<p>本线共有 '+num(w.stock)+' '+units[b]+'，每秒自动生产 '+rate(w)+'。在工作台手动领取与剧情输入是两件不同的事。</p>'}}
 $('overlay').innerHTML='<div class="shade"><section role="dialog" aria-modal="true" aria-label="'+esc(title)+'" class="panel modal">'+(broken?'':btn('close',i('close'),'x','关闭'))+'<h2>'+title+'</h2>'+body+'</section></div>';update();$('overlay').querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({preventScroll:true})
}
function notifyInput(){const el=document.querySelector<HTMLElement>('.storyPress');if(el&&!matchMedia('(prefers-reduced-motion: reduce)').matches)el.animate([{boxShadow:'0 0 0 3px #6ed9ff',filter:'brightness(1.1)'},{boxShadow:'0 0 0 0 transparent',filter:'none'}],{duration:175})}
let audio:AudioContext|null=null,airTimer=0
function stopAir(){clearTimeout(airTimer);if(audio){void audio.close().catch(()=>{});audio=null}document.querySelector('.aircheck.onAir')?.classList.remove('onAir')}
function playAir(){stopAir();const card=document.querySelector('.aircheck');if(!card)return
 card.classList.add('onAir')
 try{audio=new AudioContext();const ctx=audio;void ctx.resume().catch(()=>{});[523.25,659.25,783.99].forEach((hz,j)=>{const tone=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+.025+j*.18;tone.type='sine';tone.frequency.value=hz;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.045,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+.26);tone.connect(gain);gain.connect(ctx.destination);tone.start(t);tone.stop(t+.28)})}catch{/* 字幕保留，无音频设备仍可读 */}
 airTimer=window.setTimeout(stopAir,1050)}
function revealTripMessages(from:number){
 const f=$('flow');if(!f)return
 f.querySelectorAll<HTMLElement>('article[data-idx]').forEach(row=>{
   if(Number(row.dataset.idx)>=from)row.classList.add('tripReveal')
 })
}
function advanceTrip(run:Trip,manual?:{id:string;target:string;token:string}){
 const from=run.messages.length,items=run.itemCount
 detachAiming?.();detachAiming=undefined
 detachBuffHints?.();detachBuffHints=undefined
 clearRoundImpacts?.();clearRoundImpacts=undefined
 const playback=manual?run.play(manual.id,manual.target,manual.token):run.advance()
 if(!playback||matchMedia('(prefers-reduced-motion: reduce)').matches){
   render();revealTripMessages(from)
   if(run.itemCount>items)document.querySelector('.tripItemsButton')?.classList.add('tripFound')
   if(playback){
     const latest=new Map<string,TripImpact>()
     for(const step of playback.steps)for(const impact of actionImpacts(step))latest.set(impact.id,impact)
     if(latest.size)clearRoundImpacts=showTripImpacts($('playSurface'),Array.from(latest.values()))
   }
   return
 }
 const f=$('flow'),surface=$('playSurface'),bag=surface.querySelector<HTMLElement>('.tripItemsButton')!
 let cursor=playback.start,shownItems=playback.initialItems
 const reveal=(end:number,count:number)=>{
   for(;cursor<end;cursor++){
     f.insertAdjacentHTML('beforeend',renderMessage(run.messages[cursor],cursor,run.messages,W(),B()))
     f.lastElementChild?.classList.add('tripReveal')
   }
   if(run.anchor<0)f.scrollTop=f.scrollHeight
   if(count!==shownItems){
     bag.querySelector('b')!.textContent=String(count)
     bag.setAttribute('aria-label','持有物，共 '+count+' 件')
     bag.classList.remove('tripFound');void bag.offsetWidth;bag.classList.add('tripFound')
     shownItems=count
   }
 }
 roundPlayback=playTripRound(surface,playback,()=>cardMotion,reveal,()=>{
   roundPlayback=undefined
   if(trip===run)render()
 })
}
function change(a:string){
 if(a==='confirmRoamLeave'&&modal==='roam-leave'){a=cancelRoamFor;cancelRoamFor='';close();W().roam.session=null}
 if(g.line!==null&&W().area===SCHALE&&roamChoices(W()).length&&((!campus&&/^area[01345]$/.test(a))||(campus&&campus.pick!==SCHALE&&['meet','travel','localServices'].includes(a))||a==='roam-end')){cancelRoamFor=a;open('roam-leave');return}
 if(a==='replay'){playAir();return}stopAir()
 if(a==='close'||a==='cancel'){close(true);return}
 if(a==='temp'){g=start();facilityFocus=null;paneScroll.clear();offline=true;broken=false;close();render();return}
 if(broken)return
 if(training){
   if(a==='hudBack'){training=false;render()}
   return
 }
 if(a==='depart'&&modal==='ruins'){
   const ids=Array.from(document.querySelectorAll<HTMLInputElement>('.tripInvite input:checked'),x=>Number(x.value))
   if(!ids.length)return say('请至少选择一位学生')
   const carried=document.querySelector<HTMLInputElement>('[data-trip-carry]')?.checked?demoCarry:[]
   try{trip=new Trip(B(),ids,undefined,carried)}catch{return say('无法读取学生培养记录')}
   close();render();return
 }
 if(trip){
   if(a==='trip-motion'){cardMotion=!cardMotion;try{localStorage.setItem(tripMotionKey,cardMotion?'on':'off')}catch{}renderHud();return}
   if(a==='hudBack'){trip=null;close();render();return}
   if(roundPlayback)return
   if(a===trip.token&&trip.end){trip=null;close();render();return}
   if(a.startsWith('swap:')&&modal.startsWith('swap:')){
     const changed=trip.swap(modal.slice(5),a.slice(5))
     close()
     if(changed)render()
     return
   }
   if(a===trip.token){advanceTrip(trip);return}
   if(a==='history'||a==='trip-items'){open(a);return}
   if(a==='latest'||a.startsWith('jump')){
     close()
     const f=$('flow'),row=f.querySelector<HTMLElement>('article[data-idx="'+a.slice(4)+'"]')
     f.scrollTop=row?row.offsetTop-10:f.scrollHeight
     anchor();return
   }
   return
 }
 if(a==='menu'){const m=$('hudMenu');if(m)setMenu(m.hidden);return}
 setMenu(false)
 if(a==='hudBack'){
  if(campus&&!outside()){change('cancelMap');return}
  if(previewOnLine){previewOnLine=false;close();render();return}
  if(g.line===null){g.outside='lobby';save();render();return}
  if(W().contacts){change('switch');return}
  if(selectedFacility()){change('facilityBack');return}
  if(W().mode==='area'){change('detail');return}
  return
 }
 if(a.startsWith('svc:')){
  const [,line,area,s,k]=a.split(':')
  if(outside()||campus||Number(line)!==g.line||Number(area)!==W().area||!offered(W(),B(),s,k))return
  if(k==='districtRoam'){
    const district=districtFor(W().area);if(!district)return
    remember();close();facilityFocus=null;const w=W()
    profileRequest(w,district.profile);act(g,'area'+SCHALE);w.roam.returnArea=district.id
    w.contacts=false;w.mode='chat';setPlayback(w,'start');w.anchor=-1;save();render();return
   }
   if(k==='dailyChat'){remember();close();facilityFocus=null;W().contacts=false;W().mode='chat';W().anchor=-1;save();render();return}
   if(k==='ruins'){remember();open('ruins');return}
  if(k==='map'){remember();campus={b:B(),pick:W().area,invite:false};close();render();return}
  a=({contacts:'contacts',park:'park',story:'begin',post:W().posted?'board':'post'} as Record<string,string>)[k]??k
 }
 if(a.startsWith('spot:')){
  if(outside()||campus||W().contacts)return
  const s=identify(W(),B(),a.slice(5));if(!s)return
  remember();close();if(facilityFocus?.id!==s.id)facilityFocus={line:B(),area:W().area,id:s.id,scroll:0}
  render();return
 }
 if(a==='attributes'&&!outside()&&!campus&&W().contacts){remember();training=true;render();return}
 if(a==='facilityBack'){remember();facilityFocus=null;close();render();return}
 if(/^(person\d|history$|bag$|store$|use$|summary$|record$|sample$|resource$|stamps$|board$|restart$|ledger$)/.test(a)){if(!outside())remember();open(a);return}
 if(a==='atlas'){if(!outside())remember();close();star=true;atlas.resetMap(g.line??g.preview);render();return}
 if(star){
  if(a==='home'){if(atlas.inSubmap()){atlas.deeper()}else{star=false}}
  else if(a==='center')return atlas.center()
  else if(a==='minus'||a==='plus')return atlas.zoom(a==='plus'?1.2:1/1.2)
  else if(a.startsWith('node'))atlas.select(Number(a.slice(-1)))
  else if(a==='sub'||a==='up')atlas.deeper()
  else if(a==='unlock'){if(g.w.some(x=>x.posted))g.link=true}
  else if(a==='enter'){const n=atlas.destination();if(!g.w[n])return;const gain=visit(g,n);fromSocial=null;facilityFocus=null;star=false;campus=null;previewOnLine=false;if(gain)say('停放期间到账 '+gain+' '+units[n])}
  else return
  save();render();return
 }
 if(a==='overview'){remember();g.preview=B();previewOnLine=true;render();return}
 if(g.line===null||previewOnLine){
  if(a==='resumeWorld'){const n=g.preview;if(n!==g.line){facilityFocus=null;campus=null;fromSocial=null}const gain=visit(g,n);previewOnLine=false;if(gain)say('停放期间到账 '+gain+' '+units[n])}
  else if(a==='lobby'&&g.line===null)g.outside='lobby'
  else if(a.startsWith('preview:')&&g.line===null){const n=Number(a.slice(8));if(!g.w[n])return;g.preview=n;g.outside='overview'}
  else if(a.startsWith('confirmRestart:')&&modal==='restart'){restart(g,Number(a.slice('confirmRestart:'.length)));facilityFocus=null;paneScroll.clear();close()}
  else return
  save();render();return
 }
 const w=W(),b=B(),count=w.messages.length
 if(a.startsWith('roam-')){
  if(w.area!==SCHALE||trip||campus||w.contacts)return
  const [cmd,t,n]=a.slice(5).split(':')
  if(cmd==='bag'||cmd==='memories'||cmd==='notes'){open('roam-'+cmd);return}
  if(cmd==='season'){if(modal!=='roam-notes')return;profileRequest(w,w.roam.season?'放课':'灯市',!w.roam.season);close();save();render();return}
  if(cmd==='force'){if(modal!=='roam-notes'||!w.roam.session||w.roam.session.action||w.roam.session.cue)return
   const d=t==='site'?{site:n,reroll:true}:t==='nextsite'?{site:n}:t==='node'?{node:n}:t==='member'?{member:n}:t==='pool'?{pool:n}:t==='leave'?{leave:true}:null;if(!d)return
   playback(w,playbackToken(w),undefined,{manual:true,directive:d});save();render();open('roam-notes');return}
  if(cmd==='profile'){if(profileRequest(w,t)){save();render()}return}
  if(cmd==='bye'){if(separate(w.roam,Number(t))){w.messages.push({who:-1,text:names[Number(t)]+'在街角向老师道别。',kind:'action'});save();render()}return}
  if(cmd==='cancel-action'&&w.roam.session){const s=w.roam.session;if(!s.action||roamValid(w.roam,s.action))return;s.action=null;s.cue=undefined;s.receipts=undefined;s.note='这次经历已取消';save();render();return}
  if(cmd==='choice'||cmd==='step'){
   if(w.mode!=='chat')return
   remember();const before=w.roam.lines,oldScene=w.roam.session?.scene?.serial,oldAction=w.roam.session?.action?.serial,oldProgress=roamProgress(w),oldView=roamClickView(w),oldSelected=currentCue(w)?.selected,oldOptions=JSON.stringify(currentCue(w)?.options),oldCue=currentCue(w)?{...currentCue(w)!}:undefined
   const changed=advanceRoamClick(w,t,cmd==='choice'?Number(n):undefined);if(!changed&&!w.roam.session?.blocked)return
   if(w.anchor>=0)w.unread+=w.roam.lines-before
   save()
   const nextView=roamClickView(w),el=document.querySelector<HTMLElement>('.roamPress')
   if(changed&&el&&oldSelected===currentCue(w)?.selected&&oldOptions===JSON.stringify(currentCue(w)?.options)&&w.roam.lines===before&&oldScene===w.roam.session?.scene?.serial&&oldAction===w.roam.session?.action?.serial&&oldProgress?.node===roamProgress(w)?.node&&oldView.verb===nextView.verb&&oldView.detail===nextView.detail&&oldView.total===nextView.total){updateRoamInput(el,'roam-step:'+playbackToken(w),nextView.done,nextView.total,nextView.energy);document.querySelectorAll<HTMLElement>('#flow [data-act^="roam-choice:"]').forEach((option,index)=>option.dataset.act='roam-choice:'+playbackToken(w)+':'+index);paintFocus(w);animateRoamCompletion(oldCue,currentCue(w));animateGrowthStep(w,oldCue);return}
   render()
   if(changed){animateRoamCompletion(oldCue,currentCue(w));animateGrowthStep(w,oldCue)}
   document.querySelectorAll<HTMLElement>('#flow [data-roam-line]').forEach(el=>{if(Number(el.dataset.roamLine)>before)el.classList.add('newLine')})
   if(changed&&oldCue&&oldCue.done+1===oldCue.total&&['play','enemy','special','check'].includes(oldCue.phase)){
    document.querySelector('#flow [data-roam-line="'+oldCue.line+'"] .encHangingCard .tripCard:not(.winding)')?.classList.add('justPlayed')
   }
   document.querySelectorAll<HTMLElement>('.encHeader [data-play]').forEach(card=>{
    if(Number(card.dataset.play)>before)card.classList.add('justPlayed')
   })
   notifyInput();return
  }
  else if(cmd==='start'||cmd==='end'){
    const returnArea=cmd==='end'?w.roam.returnArea:undefined
    if(!setPlayback(w,cmd))return
    if(returnArea!==undefined&&districtFor(returnArea)){delete w.roam.returnArea;act(g,'area'+returnArea);w.mode='chat';w.anchor=-1}
   }else return
  remember();save();render();return
 }
 if(a==='cancelMap'&&campus){campus=null;render();return}
 if(a==='localmap'||a==='meetPreview'||/^route[0-5]$/.test(a)){remember()
  if(campus){if(/^route/.test(a))campus.pick=Number(a.slice(-1))}
  else campus={b,pick:a==='meetPreview'?1:a.startsWith('route')?Number(a.slice(-1)):w.area,invite:a==='meetPreview'}
  close();render();return}
 if(a==='switch'&&!campus&&W().contacts&&fromSocial&&fromSocial.line===B()){
  const src=fromSocial;fromSocial=null;remember();W().contacts=src.contacts;campus=src.campus;if(src.campus)W().student=src.student
  close();save();render();if(src.dialog)open(src.dialog);return
 }
 if((!W().contacts||campus)&&(a==='switch'||a==='contacts'||/^dm[0-2]$/.test(a)))fromSocial={line:B(),campus,contacts:W().contacts,student:W().student,dialog:modal}
 if(campus){
  if(campus.b!==g.line){campus=null;facilityFocus=null;render();return}
  if(a==='travel'||a==='localServices'||a==='meet'){const c=campus;campus=null;facilityFocus=null;if(a==='meet'){if(!c.invite||c.pick!==1||w.chats[0].arrived||!w.invited)return;act(g,'meet')}else{act(g,'area'+c.pick);w.contacts=false;w.mode=a==='travel'?'chat':'area'}w.anchor=-1;save();render();return}
  else if(/^area[0-5]$/.test(a)){campus.pick=Number(a.slice(-1));render();return}
  else if(a==='switch'||a.startsWith('dm')||a==='detail'){if(a==='switch')a='contacts';campus=null}
  else return
 }
 remember();close()
 const initialAnchor=w.anchor
 if(a==='park'){fromSocial=null;facilityFocus=null;park(g);save();render();return}
 if(a==='switch'||a==='contacts'||/^dm[0-2]$/.test(a)){w.contacts=a==='switch'?!w.contacts:true;if(a.startsWith('dm'))w.student=Number(a.slice(-1));if(w.contacts&&stream().anchor<0)stream().unread=0}
 else if(a==='detail'){w.contacts=false;if(selectedFacility()){facilityFocus=null;w.mode='area'}else w.mode=w.mode==='area'?'chat':'area'}
 else if(/^area[0-5]$/.test(a)){facilityFocus=null;w.contacts=false;act(g,a);w.areaScroll=0}
 else if(a==='chatter'){
  if(trip)return
  const result=chatter(w,b)
  if(!result)return
  save()
  if(result==='charging'){
   const el=document.querySelector<HTMLElement>('.storyPress')
   const input=passiveInput(w,b)
   if(el)updateMeter(el,input.done,input.total)
   else render()
  }else{
   render()
   if(result==='line')$('flow')?.querySelector('article:last-of-type')?.classList.add('newLine')
   else{
    document.querySelector('.storyPress')?.classList.add('paid')
    say(units[b]+' +'+payout)
   }
  }
  notifyInput()
  return
 }
 else if(a==='begin'||a==='daily'){if(!active(w)&&!begin(w,b))return;facilityFocus=null;w.contacts=false;w.work=true;w.mode='chat';w.anchor=-1}
 else if(a.startsWith('press:')||a.startsWith('pick:')){
  const [kind,token,j]=a.split(':');if(!advance(w,b,token,kind==='pick'?Number(j):undefined))return
  const p=prompt(w)
  if(w.messages.length===count&&p?.s.done&&kind==='press'){
   const el=document.querySelector<HTMLButtonElement>('.storyPress')
   if(el){updateStoryInput(el,w);save();notifyInput();return}
  }
  w.anchor=-1
 }else if(a==='toggle'||a==='resume'){facilityFocus=null;w.work=a==='toggle'?!w.work:false;w.mode='chat'}
 else if(a==='task'||a==='choice'){facilityFocus=null;w.mode='chat';w.contacts=false;w.work=false;render();const f=$('flow'),el=f?.querySelector<HTMLElement>('.'+a);if(el){f.scrollTop=el.offsetTop-16;anchor()};save();return}
 else if(a==='latest'){stream().anchor=-1;stream().unread=0;const f=$('flow');if(f)f.scrollTop=f.scrollHeight}
 else if(a.startsWith('jump')){const j=Number(a.slice(4)),f=$('flow');const row=f?.querySelector<HTMLElement>('article[data-idx="'+j+'"]');if(f&&row){f.scrollTop=row.offsetTop-10;f.querySelector('.justLocated')?.classList.remove('justLocated');row.classList.add('justLocated');anchor()}}
 else if(a==='fac'||a==='enh'){w.tab=Number(a==='enh');w.rightScroll=0}
 else if(a.startsWith('batch'))w.batch=Number(a.slice(5))
 else if(a==='arrived')return say('已在校门口见过阿遥')
 else{
  if(a.startsWith('job:')){if(Number(a.slice(4))!==w.step)return;a='step'}
  if(a.startsWith('buy')&&!spots(w,b).some(s=>s.index===Number(a.slice(-1))))return
  if(a==='step'&&w.area!==0)return
  const result=act(g,a);if(result)say(result)
  if(a==='tune'){facilityFocus=null;w.mode='chat';w.contacts=false;w.anchor=-1}
  if(a==='go'||a==='later'){facilityFocus=null;w.work=true;w.mode='chat'}
  if(a==='take'||a==='step'){w.work=false;w.anchor=-1}
  if(a==='shop')open('bag');if(a==='join')open('person0')
 }
 if(initialAnchor>=0&&w.anchor>=0)w.unread+=Math.max(0,w.messages.length-count)
 save();render();if(a==='tune'){const f=$('flow'),card=f?.querySelector<HTMLElement>('.aircheck');if(card){card.scrollIntoView({block:'nearest'});playAir()}}if(a==='begin'||a==='daily'||a.startsWith('press:')||a.startsWith('pick:')){
  if(a.startsWith('press:'))notifyInput()
  for(let j=count;j<w.messages.length;j++)$('flow')?.querySelector('article[data-idx="'+j+'"]')?.classList.add('newLine')
 }
}
let last='',at=0,barrier={x:-9999,y:-9999,until:0}
document.addEventListener('click',e=>{const t=e.target as Element;if(!t.closest('.menuDock'))setMenu(false);if(t.classList.contains('shade')&&!broken)return close(true)
 const el=t.closest<HTMLElement>('[data-act]');if(!el||!el.isConnected||modal&&!el.closest('#overlay')||(el as HTMLButtonElement).disabled)return
 const a=el.dataset.act!,group=a.startsWith('roam-choice:')?'roam-choice':a.startsWith('press:')?a.split('-').slice(0,-1).join('-'):a.startsWith('job:')?'job':a.startsWith('roam-step:')?'roam-step':a,n=performance.now()
 if(e.detail>0&&n<barrier.until&&Math.hypot(e.clientX-barrier.x,e.clientY-barrier.y)<12)return
 if(e.detail>0&&a.startsWith('press:')&&!outside()){const p=prompt(W());if(p&&p.s.done+1===p.s.total)barrier={x:e.clientX,y:e.clientY,until:n+240}}
 // Only guard the transition into a freshly displayed choice; uninterrupted charging stays responsive.
 const wasChoice=!outside()&&W().area===SCHALE&&W().roam.session?.cue?.phase==='choice'
 if(e.detail>1&&group!==last&&n-at<380&&group!=='roam-choice'&&group!=='roam-step')return
 last=group;at=n
 const r=el.getBoundingClientRect(),origin=e.detail>0?{x:e.clientX,y:e.clientY}:{x:r.left+r.width/2,y:r.top+r.height/2}
 navigateWithRipple(a,origin,()=>{change(a);if(!wasChoice&&e.detail>0&&!outside()&&W().area===SCHALE&&W().roam.session?.cue?.phase==='choice')barrier={x:e.clientX,y:e.clientY,until:performance.now()+240}})})
installEncounterCardInspection()
installHoldClick(el=>{
 if(broken||modal||outside()||trip||training||campus||W().contacts||W().mode!=='chat')return false
 if(el.dataset.act?.startsWith('roam-step:')){
  const s=W().roam.session,c=currentCue(W())
  // A real explicit choice still needs a choice; default options behave exactly like Click.
  return !!s&&!s.blocked&&(c?.phase!=='choice'||c.selected!==undefined)
 }
 return true
})
document.addEventListener('keydown',e=>{
 if(e.key==='Tab'&&modal){
  const buttons=Array.from($('overlay').querySelectorAll<HTMLElement>('button:not(:disabled),select,input'))
  if(!buttons.length)return
  const first=buttons[0],last=buttons[buttons.length-1]
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  return
 }
 if(e.key!=='Escape'||broken)return;if(modal)close(true);else if($('hudMenu')&&!$('hudMenu').hidden)setMenu(false,true);else{
  const a=trip?'hudBack':star?'home':campus?'cancelMap':previewOnLine||g.line!==null&&(W().contacts||W().mode==='area'||selectedFacility())?'hudBack':''
  if(a){const r=document.activeElement?.getBoundingClientRect(),origin=r&&r.width?{x:r.left+r.width/2,y:r.top+r.height/2}:{x:innerWidth/2,y:innerHeight/2};navigateWithRipple(a,origin,()=>change(a))}
 }})
function settleLive(){if(g.line!==null)return settle(W());return 0}
function resume(){const gain=settleLive();save();update();if(gain)say('离开期间到账 '+num(gain))}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(roundPlayback)render();settleLive();remember();save()}else resume()})
window.addEventListener('pagehide',()=>{roundPlayback?.();roundPlayback=undefined;stopAir();settleLive();remember();save()})
// Single foreground pulse. Never catch up missed pauses or mutate a captured previous world.
setInterval(()=>{if(!document.hidden){const gain=settleLive();if(gain)save();update()}},500)
render();if(broken)open('broken');else{resume();if(fromOld)say('已另存新版进度；旧记录和原始存档均保留')}
