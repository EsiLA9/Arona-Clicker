import {act,topics,roles,start,quote,visit,park,restart,settle,estimate,restore,key,oldKey,status,rate,worlds,places,units,names,type Msg} from './engine'
import {begin,prompt,advance,active,candidates,tale} from './stories'
import {spots,identify,offered,type Spot} from './spots'
import {avatar,item,icon as i,skyline,logo} from './art'
import * as atlas from './atlas'
const $=(id:string)=>document.getElementById(id)!
const esc=(s:string)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const num=(n:number)=>n.toLocaleString('en-US')
let g=start(),offline=false,broken=false,fromOld=false,star=false,modal='',scrollMiddle='',scrollLeft='',scrollRight=''
type Campus={b:number;pick:number;invite:boolean;source:string}
let campus:Campus|null=null
try{const raw=localStorage.getItem(key),old=raw?null:localStorage.getItem(oldKey);if(raw||old){g=restore((raw||old)!,!raw);fromOld=!raw}}catch(e){if(e instanceof DOMException)offline=true;else broken=true}
const B=()=>{if(g.line===null)throw Error('当前没有活动世界');return g.line}
const W=()=>g.w[B()]
const btn=(a:string,t:string,c='',title='')=>`<button type="button" data-act="${a}" class="${c}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${t}</button>`
const primary=(a:string,t:string)=>btn(a,t+i('arrow'),'primary')
let timer=0
function say(t:string){if(!t)return;$('toast').textContent=t;$('toast').className='show';clearTimeout(timer);timer=window.setTimeout(()=>$('toast').className='',2200)}
function save(){if(!offline&&!broken)try{localStorage.setItem(key,JSON.stringify(g))}catch{offline=true;say('存储不可用：本次仅在当前页面保留')}}
function stream(){const w=W();return w.contacts?w.chats[w.student]:w}
function hero(){
 const w=W(),count=w.chats.reduce((v,c)=>v+c.unread,0)
 const social=w.contacts&&!campus,label=social?'返回区域':'通讯录'
 const base=skyline+'<small>'+worlds[B()]+'　/　0'+(B()+1)+'</small>'
 return '<div class="heroWrap">'+(social?'<div class="banner socialBanner">'+base+'<h2>通讯录</h2></div>':
 btn('detail',base+'<h2>'+places[w.area]+i('right')+'</h2>','banner','区域详情'))+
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
 return `<aside class="right panel dossier tone${n}"><div class="portrait">${skyline}<small>STUDENT　/　0${n+1}</small>${avatar(n)}<b>${names[n]}</b><span>${!n&&b?'电台值守':roles[n]}</span></div>
 <div class="facts"><h3>学生档案</h3><p>${bio[n][b]}</p>
 <dl><dt>所属世界</dt><dd>${worlds[b]}</dd><dt>常去地点</dt><dd>${places[n===1?1:0]}</dd>
 <dt>默契</dt><dd class="bond">${'♥'.repeat(v)+'♡'.repeat(3-v)}</dd></dl>
 <h3>相处记录</h3>${c.photo===3?'<small class="collected">'+i('star')+' 已收录纪念贴纸</small>':''}<p>${c.reply<0?'她在等你的回复。':topics[b][n][c.reply][1]}</p>
 ${n===0?btn('person0',i('people')+(w.member?'社员培养':'查看入社条件'),'secondary'):btn('route'+(n===1?1:0),i('pin')+'查看常去地点','secondary')}
 </div></aside>`
}
function personal(){
 const w=W(),n=w.student,c=w.chats[n]
 const photo=c.photo<3?btn('photo',i('star')+['拍张纪念贴纸','摆好姿势','按下快门'][c.photo],'secondary'):''
 const replies=(n===0&&w.facts.includes('help')&&!w.facts.includes('radio')?primary('clue','听阿遥读手册'):'')+(c.reply<0?topics[B()][n].map((t,j)=>btn('reply'+j,t[0],j?'secondary':'primary')).join(''):
 photo+(n===0&&w.invited&&!c.arrived?primary('meetPreview','查看赴约地点'):btn('switch',i('back')+'返回','secondary')))
 return `<section class="chat panel private tone${n}"><div class="chatTitle">${i('mail')}<b>${names[n]}</b><span>个人聊天空间</span>${btn('history',i('list'),'','会话记录')}</div>
 <div id="flow" role="log">${c.messages.map(message).join('')}</div><div id="unread"></div><div class="actions">${replies}</div></section>`
}
function left(){
 const w=W(),b=B()
 return `<aside class="left panel">
 ${hero()}
 <div class="side"><h3>当前区域</h3>
 ${places.map((n,j)=>btn('area'+j,i(j?'gate':'mic')+n+(j===w.area?'<em>当前</em>':i('right')),'area '+(j===w.area?'active':''))).join('')}
 <h3>附近学生 <small>02</small></h3>
 ${(w.area?[1,0]:[0,2]).map(j=>btn('dm'+j,avatar(j)+names[j]+'<u></u>'+i('right'),'person')).join('')}
 <div class="todo"><h3>待办事项</h3>
 ${btn('task',i('mail')+(w.step===5?'委托记录':b?'线路检查':'放学后的校样')+i('right'))}
 ${btn('area1',i(w.posted?'check':'pin')+(w.posted?'已完成交付':b?'点亮公告牌':'送出 20 份校刊'))}</div>
 </div></aside>`
}
const jobName=()=>B()?'线路检查':'放学后的校样'
function message(m:Msg,index:number){
 const w=W(),j=m.who,b=B()
 let html=''
 if(m.kind==='action')html='<div class="notice">'+i('star')+esc(m.text)+'</div>'
 else if(m.kind==='area'||m.kind==='notice')html='<div class="notice">'+i(m.kind==='area'?'pin':'check')+esc(m.text)+'</div>'
 else if(m.kind==='summary')html=btn('summary',i('star')+esc(m.text)+i('right'),'slip')
 else{
  let body='<div class="bubble">'+esc(m.text)+'</div>'
  if(m.kind==='aircheck')body='<div class="aircheck"><div><small>ON AIR　/　试播记录</small>'+i('mic')+'</div><p>'+esc(m.text)+'</p>'+btn('replay','▷ 重播台标','replay')+'</div>'
  if(m.kind==='task')body=btn(w.step<0?'take':w.step<5?'resume':'record',item(b?4:3)+
   '<div><small>互动委托</small><b>'+esc(m.text)+'</b><span>'+(w.step<0?'点击接取':w.step<5?'进行中　'+w.step+' / 5':'已完成　5 / 5')+'</span></div>'+i('right'),'quest')
  if(m.kind==='photo')body='<div class="sticker tone'+j+'">'+avatar(j)+'<b>✦ '+esc(m.text)+' ✦</b></div>'
  if(m.kind==='clue')body=w.facts.includes('radio')?'<div class="bubble">'+esc(m.text)+'</div>':btn('clue',i('book')+'阿遥的值班手册：读一段给你听？','inviteCard');
  if(m.kind==='invite')body=btn(w.chats[0].arrived?'arrived':'meetPreview',i('pin')+'<div><small>校门口 · '+(w.chats[0].arrived?'已赴约':'放学邀约')+'</small><b>'+esc(m.text)+'</b></div>'+i('right'),'inviteCard')
  if(m.kind==='response')body='<div class="quote">回复 · '+esc(stream().messages[2]?.text??'')+'</div>'+body
  if(m.kind==='choice')body+='<div class="opts">'+(w.answer?'已回应':btn('go','现在出发')+btn('later','稍后再去'))+'</div>'
  if(m.kind==='sample')body+=btn('sample',b?'查看电表':'看看成品','minor')
  html=`<div class="msg ${j===3?'me':''}">${j===3?'':btn(w.contacts?'person'+j:'dm'+j,avatar(j),'av',names[j])}<div>${j===3||m.kind==='task'?'':'<strong>'+names[j]+'</strong>'}${body}</div></div>`
 }
 return '<article data-idx="'+index+'" class="'+m.kind+'">'+html+'</article>'
}
function currentStoryButton(){
 const w=W(),p=prompt(w)
 if(!p){const next=candidates(w,B())[0];return next?primary('begin','听听「'+next.title+'」'):'<span class="endline">'+i('check')+'这里的故事暂时告一段落</span>'}
 if(p.beat.choices)return '<div class="decisions">'+p.beat.choices.map((k,j)=>btn('pick:'+p.token+':'+j,k.label,'responseBtn')).join('')+'</div>'
 return btn('press:'+p.token,'<span>'+i(p.s.total>1?'aim':'check')+' '+p.beat.button+'</span>'+(p.s.total>1?'<b class="tally">'+p.s.done+' / '+p.s.total+'</b>':'')+'<span class="inputMeter" style="width:'+p.s.done/p.s.total*100+'%"></span>','primary storyPress')
}
function actionRow(){
 const w=W(),story=w.work||w.area===1
 return '<div class="actions">'+(w.area===0?btn('toggle',i(story?'mail':'chat')+(story?'区域委托':'区域日常'),'secondary'):'')+
 (story?currentStoryButton():w.step===5&&!w.answer?btn('later','稍后再去','secondary')+primary('go','现在出发'):w.step===5?primary('begin','在广播室待一会儿'):primary(w.step<0?'take':'job:'+w.step,status(w,B())))+'</div>'
}
function chat(){return '<section class="chat panel"><div class="chatTitle">'+i('chat')+'<b>'+places[W().area]+'</b><span>区域会话</span>'+btn('history',i('list'),'','会话记录')+'</div><div id="flow" role="log">'+W().messages.map(message).join('')+'</div><div id="unread"></div>'+actionRow()+'</section>'}
const about=(b:number,j:number)=>[ ['校样在窗台上一张张晾干。隔壁的广播还没有散场。','校刊从这里送出去。风每翻一页，千禾就得追上一步。'],['校园停课，广播室留下了一盏值班灯。','站牌那头还有人等车，停课通知需要一点电。'] ][b][j]
function svc(s:Spot,k:Spot['services'][number],full=false){return '<button type="button" data-act="svc:'+B()+':'+W().area+':'+s.id+':'+k.id+'" class="serviceLink" '+(k.reason?'disabled title="'+k.reason+'"':'')+'>'+i(k.id==='park'?'plane':k.id==='map'?'pin':k.id==='contacts'?'mail':'right')+k.label+(full&&k.reason?'<small>'+k.reason+'</small>':'')+'</button>'}
function spotRow(s:Spot){
 const b=B()
 return '<div class="spotRow"><div class="spotLine">'+btn('spot:'+s.id,'<span class="spotSymbol">'+(s.index===undefined?i(s.icon):item(s.index))+'</span><span><b>'+s.name+'</b><small>'+(s.production?'Lv. '+s.level+'　·　每台 +'+s.production+'/s':'公共服务')+'</small></span>','spotName')+
 (s.index===undefined?'':btn('buy'+s.index,'<span data-cost="'+s.index+'"></span>','price'))+'</div><div class="spotLinks">'+s.services.filter(k=>!k.reason||k.id==='post').slice(0,3).map(k=>svc(s,k)).join('')+'</div></div>'
}
function right(){
 const b=B(),w=W()
 return '<aside class="right panel"><div class="tabs">'+btn('fac','设施',w.tab?'':'on')+btn('enh','强化',w.tab?'on':'')+'</div><div class="economy"><div class="count">'+i(b?'bolt':'paper')+units[b]+'库存</div><div class="numbers"><b id="total"></b><strong id="ps"></strong></div></div>'+
 (w.tab?'<div class="feature"><span class="spotSymbol">'+i('graph')+'</span><small>校内联络</small><h2>远程联络协议</h2><p>把校门值班亭接入广播室：在校门口也能签退、撤离本轮。</p>'+ (w.protocol?'<strong>'+i('check')+' 已接通</strong>':btn('protocol','接通 · 12 '+units[b],'secondary'))+'</div>':
 (spots(w,b).some(s=>s.index!==undefined)?'<div class="batch">购买数量 '+[1,10,0].map(n=>btn('batch'+n,n?'×'+n:'MAX',w.batch===n?'on':'')).join('')+'</div>':'')+spots(w,b).map(spotRow).join(''))+
 '<div class="goal"><b>'+i('pin')+(b?'校门口 · 恢复供电':'校门口 · 校刊交付')+'</b><span id="progress"></span><progress max="20" id="bar"></progress>'+btn(w.posted?'person0':w.area?'post':'area1',w.posted?'查看社员':w.area?'确认交付　−20':'前往校门口'+i('arrow'))+'</div></aside>'
}
function areaSpace(){
 const w=W(),b=B(),p=active(w),t=p?tale(p.id):candidates(w,b)[0],here=spots(w,b)
 return '<section class="panel space" data-middle="area"><div class="chatTitle">'+i('pin')+'<b>'+places[w.area]+'</b><span>区域</span>'+btn('detail',i('back')+'回聊天')+'</div><div id="areaScroll"><div class="areaMast">'+skyline+'<small>'+worlds[b]+'　 /　 AFTER CLASS</small><h2>'+places[w.area]+'</h2><p>'+about(b,w.area)+'</p>'+btn('localmap',i('pin')+'校园地图')+'</div>'+
 '<div class="spaceBody"><h3>这里可以做什么</h3><div class="quickServices">'+here.filter(s=>s.services.length).flatMap(s=>s.services.slice(0,2).map(k=>svc(s,k,true))).join('')+'</div>'+
 (t?'<h3>'+(p?'未完的故事':'听见了什么')+'</h3>'+btn('begin','<span class="miniFace">'+avatar(t.who)+'</span><span><small>'+names[t.who]+'　·　'+(p?'接着上次':'区域日常')+'</small><b>'+t.title+'</b><span>'+t.tease+'</span></span>'+i('right'),'vignette'):'<p class="quiet">窗外的风还在吹。这里暂时没有新的事。</p>')+
 '<h3>在场的人</h3><div class="attend">'+(w.area?[1,0]:[0,2]).map(k=>btn('dm'+k,avatar(k)+'<span>'+names[k]+'<small>'+['在校对便笺','正在值班','在听回声'][k]+'</small></span>')).join('')+'</div><details><summary>看看周围</summary><p>'+about(b,w.area)+'</p></details>'+
 (t?btn('begin',i('chat')+'在'+places[w.area]+'待一会儿','minor'):'')+'</div></div></section>'
}
function campusCenter(){const w=W(),c=campus!
 return '<section class="panel mapSpace"><div class="chatTitle">'+i('pin')+'<b>校园地图</b><span>'+worlds[B()]+'</span>'+btn('cancelMap',i('back')+'返回')+'</div><div class="campusCanvas"><div class="mapCaption"><small>SCHOOL ROUTE　/　0'+(B()+1)+'</small><h2>放学路线</h2></div><svg viewBox="0 0 600 360" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 285L620 85M130 -20L295 390M340 390L545 -10" stroke="white" stroke-width="24" fill="none"/><path d="M118 121L286 201L470 235" stroke="#fff" stroke-width="12" fill="none"/><path d="M118 121L286 201L470 235" stroke="#3184cb" stroke-width="4" stroke-dasharray="9 6" fill="none"/></svg><span class="corridor">◇ 连廊</span>'+places.map((n,j)=>btn('route'+j,i(j?'gate':'mic')+'<b>'+n+'</b><small>'+(j===w.area?'● 实际位置':'经连廊可达')+'</small>','mapStop pos'+j+(c.pick===j?' picked':''))).join('')+'<div class="mapLegend">● 所在地　◎ 正在查看</div></div></section>'
}
function campusRight(){const w=W(),b=B(),c=campus!,j=c.pick,local=j===w.area
 return '<aside class="panel right mapFacts"><small>DESTINATION　/　0'+(j+1)+'</small><h2>'+places[j]+'</h2><strong>'+i(local?'aim':'pin')+(local?'当前所在地':'可达 · 经过连廊')+'</strong><p>'+about(b,j)+'</p><h3>到场服务</h3>'+spots(w,b,j).filter(s=>s.services.length).map(s=>'<div class="mapSpot">'+i(s.icon)+'<span><b>'+s.name+'</b><small>'+s.services.map(k=>k.label).join(' · ')+'</small></span></div>').join('')+(j===1?'<p class="quiet">'+(w.protocol?'远程联络已接通。':'远程撤离：需先取得远程联络协议。')+'</p>':'')+'<div class="mapAction">'+(c.invite&&j===1&&w.invited&&!w.chats[0].arrived?primary('meet','确认赴约'):'')+(c.invite&&j===1&&w.invited&&!w.chats[0].arrived?btn(local?'localServices':'travel',local?'查看本地服务':'仅前往，不赴约','secondary'):primary(local?'localServices':'travel',local?'查看本地服务':'前往'+places[j]))+btn('cancelMap','取消预览','secondary')+'</div></aside>'}
function header(){const w=g.line===null?null:W();return '<header><div class="brand">'+logo+'Arona<span>Clicker</span></div><div class="topStats">'+(w?btn('resource',i(B()?'bolt':'paper')+units[B()]+' <b id="stock"></b><strong id="speed"></strong>')+btn('person0',i('coin')+' 社章 <b>'+w.coins+'</b>'):'<small>放课之后　/　线外</small>')+'</div><div class="tools">'+(star?btn('home',i('back')+(w?'返回游戏':'返回大厅'),'mapBtn'):(w?btn('bag',i('bag')+'书包')+btn('store',i('shop')+'小卖部')+btn('overview',i('book')+'本轮概览'):'')+btn('atlas',i('graph')+'世界星图','mapBtn'))+'</div></header>'}
let previewOnLine=false
function overview(){const b=g.preview,w=g.w[b],sessions=w.sessions.filter(s=>s!==null)
 return '<section class="outsideOverview"><div class="overviewArt">'+skyline+'<small>WORLD RECORD　/　0'+(b+1)+'</small><h1>'+worlds[b]+'</h1><p>'+places[w.area]+'　·　'+(g.line===b?'正在游玩':w.started?'本轮已停放':'尚未开始')+'</p></div><div class="overviewBody"><div class="recordHead"><b>'+i('book')+' 本轮记录</b><span>地点和未完的对话会留下</span></div><div class="recordGrid"><div><small>生产设施</small><b>'+w.machines.reduce((a,n)=>a+n,0)+' 台 · '+rate(w)+'/s</b></div><div><small>学生</small><b>'+names[w.student]+(w.member?' · 阿遥已入社':' · 最近会话')+'</b></div><div><small>未完故事</small><b>'+ (sessions.map(s=>tale(s.id).title+' '+s.done+'/'+s.total).join('、')||'暂无')+'</b></div><div><small>预计停放收益</small><b id="estimate"></b></div></div><div class="outsideActions">'+primary('resumeWorld',g.line===b?'回到游戏':w.started?'继续本轮':'进入世界线')+btn('atlas',i('graph')+'世界星图','secondary')+(g.line===null?btn('lobby','去线外大厅','secondary')+btn('restart','彻底重开本轮','plain'):'')+'</div></div></section>'
}
function bulletin(){const b=g.recent[0]??0,w=g.w[b],p=w.sessions.find(x=>x!==null)
 return '<div class="bulletin"><span>'+i('mail')+'</span><div><small>全局消息 · 放学联络台</small><p>'+ (g.summary?'两边都传来了签收的消息。世界不同，校门口的灯还是亮了。':g.link?'共用联络簿已开启。两条线的待办，现在可以一起查阅。':p?names[tale(p.id).who]+'替你把位置留好了。回到「'+worlds[b]+'」，还从刚才那句话继续。':'值班记录已收好。离开期间，不会有人替你选择下一句回答。')+'</p></div></div>'}
function lobby(){return '<div class="layout lobby"><aside class="left panel"><div class="banner">'+skyline+'<small>AFTER CLASS</small><h2>线外大厅</h2></div><div class="side"><h3>最近的世界</h3>'+g.recent.map(b=>btn('preview:'+b,i('book')+worlds[b]+i('right'),'area')).join('')+'</div></aside><section class="panel lobbyMiddle"><small>BETWEEN WORLDS</small><h1>下一站，去哪儿？</h1><p>没有活动世界线。你留下的事，回来时再继续。</p>'+bulletin()+'<h3>可以继续</h3>'+g.recent.map(b=>btn('preview:'+b,i('mail')+'<span><b>'+worlds[b]+'</b><small>'+places[g.w[b].area]+'　·　'+(g.w[b].sessions.some(s=>s)?'还有没说完的话':'看看本轮记录')+'</small></span>'+i('right'),'vignette')).join('')+'</section><aside class="right panel globalServices"><h3>全局服务</h3>'+btn('atlas',i('graph')+'世界星图','secondary')+(g.link?btn('ledger',i('book')+'共用联络簿','secondary'):'<p>完成一次交付后，可在星图开启共用联络簿。</p>')+'</aside></div>'}
const outside=()=>star||g.line===null||previewOnLine
function update(){if($('estimate'))$('estimate').textContent=(g.line===g.preview?'游玩中':'约 '+num(estimate(g.w[g.preview]))+' '+units[g.preview])
 if(g.line===null)return
 const w=W();if($('stock')){$('stock').textContent=num(w.stock);$('speed').textContent='+'+rate(w)+'/s'}
 if($('total')){$('total').textContent=num(w.stock);$('ps').textContent='+'+rate(w)+' /s';$('progress').textContent=w.posted?'已签收':Math.min(20,w.stock)+' / 20';($('bar') as HTMLProgressElement).value=w.posted?20:w.stock}
 document.querySelectorAll<HTMLElement>('[data-cost]').forEach(el=>{const {n,price}=quote(w,Number(el.dataset.cost));el.textContent=n&&w.stock>=price?'购 '+n+' · '+num(price):'需 '+num(price);el.parentElement!.setAttribute('aria-label','购买 '+(n||1)+' 台，价格 '+price+' '+units[B()]);el.parentElement!.classList.toggle('can',n>0&&w.stock>=price)})
 document.querySelectorAll<HTMLButtonElement>('[data-act$=":post"]').forEach(el=>{el.disabled=!w.posted&&w.stock<20;el.title=el.disabled?'需 20 '+units[B()]:'';const s=el.querySelector('small');if(s)s.textContent=el.title})
}
function anchor(){const f=$('flow');if(!f||g.line===null||outside()||campus)return;const w=stream()
 if(f.scrollTop+f.clientHeight>=f.scrollHeight-5){w.anchor=-1;w.unread=0}else{const row=Array.from(f.children).find(e=>(e as HTMLElement).offsetTop+e.clientHeight>f.scrollTop) as HTMLElement;if(row){w.anchor=Number(row.dataset.idx);w.offset=f.scrollTop-row.offsetTop}}
 if($('unread'))$('unread').innerHTML=w.anchor<0?'':btn('latest',(w.unread?'下方 '+w.unread+' 条':'回到最新')+i('down'))
}
function remember(){if(outside())return;anchor();const w=W();if($('areaScroll'))w.areaScroll=$('areaScroll').scrollTop
 if(!campus&&!w.contacts){w.leftScroll=document.querySelector('.side')?.scrollTop??0;w.rightScroll=document.querySelector('.right')?.scrollTop??0}}
function render(){
 const app=$('app');document.body.classList.toggle('b',g.line===1)
 if(outside()){app.innerHTML=header()+(star?atlas.mapView(g):g.line===null&&g.outside==='lobby'?lobby():overview());scrollLeft=scrollMiddle=scrollRight='';if(star)atlas.wireMap();update();return}
 const w=W(),social=w.contacts&&!campus,l=social?roster():left(),m=campus?campusCenter():social?personal():w.mode==='area'?areaSpace():chat(),r=campus?campusRight():social?profile():right()
 if(!app.querySelector('.layout:not(.lobby)')||!app.querySelector('header #stock')){app.innerHTML=header()+'<div class="layout"><div></div><div></div><div></div></div>';scrollLeft=scrollMiddle=scrollRight=''}else{
 const h=app.querySelector('header')!;if(h.dataset.line!==String(B())||h.dataset.coins!==String(w.coins))h.outerHTML=header()}
 const h=app.querySelector('header')!;h.dataset.line=String(B());h.dataset.coins=String(w.coins)
 const layout=app.querySelector('.layout')!,newMiddle=m!==scrollMiddle
 if(l!==scrollLeft){layout.children[0].outerHTML=l;scrollLeft=l;const side=layout.querySelector<HTMLElement>('.side');if(side)side.scrollTop=w.leftScroll}
 if(newMiddle){layout.children[1].outerHTML=m;scrollMiddle=m}
 if(r!==scrollRight){layout.children[2].outerHTML=r;scrollRight=r;if(!social&&!campus)(layout.children[2] as HTMLElement).scrollTop=w.rightScroll}
 if(newMiddle&&$('areaScroll'))$('areaScroll').scrollTop=w.areaScroll
 const f=$('flow');if(newMiddle&&f){const v=stream();f.scrollTop=v.anchor<0?f.scrollHeight:((f.children[v.anchor] as HTMLElement)?.offsetTop||0)+v.offset;f.onscroll=()=>{if(f===$('flow')){anchor();save()}};anchor()}
 update()
}
function close(){modal='';$('overlay').innerHTML=''}
function open(id:string){modal=id;let title='',body=''
 if(id==='restart'){const b=g.preview;title='彻底重开「'+worlds[b]+'」？';body='<p>只清除这条线的本轮库存、设备、人物和故事记录。不自动进入，也不改变另一条线或已经开启的全局联络簿。</p>'+btn('cancel','保留本轮','secondary')+primary('confirmRestart:'+b,'确认重开这一轮')}
 else if(id==='broken'){title='无法读取试玩记录';body='<p>原记录不会被覆盖。你可以暂时用一份空白进度试玩。</p>'+primary('temp','保留原档，仅本页试玩')}
 else if(id==='ledger'){title='共用联络簿';body=g.w.map((w,b)=>'<h3>'+worlds[b]+'</h3><p>'+places[w.area]+'　·　'+(w.posted?'已完成交付':'还有一次校门口交付')+'</p>').join('')}
 else{const w=W(),b=B(),gift=b?'值班本':'校样'
 if(id.startsWith('spot:')){const s=identify(w,b,id.slice(5));if(!s)return close();title=s.name;body='<div class="profile">'+i(s.icon)+'<p>'+s.blurb+'</p></div><h3>在这里</h3>'+s.services.map(k=>svc(s,k,true)).join('')+(s.production?'<p>每台每秒生产 '+s.production+' '+units[b]+' · 持有 '+s.level+' 台</p>':'')}
 else if(id.startsWith('person')){const j=Number(id.slice(-1));title=names[j];body='<div class="profile">'+avatar(j)+'<p>'+bio[j][b]+'</p></div>';if(j===0)body+='<p>社章 '+w.coins+'　·　熟练度 '+Number(w.trained)+'</p>'+(w.trained?'已完成练习':w.member?primary(w.item?'use':'store',w.item?'使用'+gift:'去小卖部'):w.coins?primary('join','邀请入社 · 1 社章'):'完成校门口交付可获得 3 枚社章。');if(!w.contacts)body+=primary('dm'+j,'发消息')}
 else if(['bag','store','use'].includes(id)){title=id==='bag'?'书包':id==='store'?'小卖部':'交给阿遥？';body='<div class="profile">'+item(3)+'<b>'+gift+'</b></div><p>持有 '+Number(w.item)+'　·　社章 '+w.coins+'</p>'+(w.trained?'今天的练习已经完成。':w.item?(w.member?primary(id==='use'?'train':'use',id==='use'?'确认练习':'使用'+gift):primary('person0','先邀请阿遥')):id==='store'?(w.coins?primary('shop','购买 · 1 社章'):'先去校门口完成交付。'):primary('store','去小卖部'))}
 else if(id==='record'){title=jobName();body='<p>'+status(w,b)+'　·　回看不会重放。</p>'}
 else if(id==='summary'){title='放学小结';body=g.w.map((x,j)=>'<h3>'+worlds[j]+'</h3><p>'+ (x.posted?'完成交付':'暂未交付')+' · 产量 '+rate(x)+'/s</p>').join('')}
 else if(id==='board'){title='值班签收单';body='<p>'+ (b?'站牌亮了，末班车还在。':'最后一份校刊已经送给风了。')+'</p>'}
 else if(id==='history'){title='会话记录';body=stream().messages.map((m,j)=>btn('jump'+j,(names[m.who]|| (m.who===3?'老师':'区域'))+'　'+esc(m.text),'history')).join('')}
 else{title=units[b]+'库存';body='<p>本线共有 '+num(w.stock)+' '+units[b]+'，每秒自动生产 '+rate(w)+'。在工作台手动领取与剧情输入是两件不同的事。</p>'}}
 $('overlay').innerHTML='<div class="shade"><section role="dialog" aria-label="'+esc(title)+'" class="panel modal">'+(broken?'':btn('close',i('close'),'x','关闭'))+'<h2>'+title+'</h2>'+body+'</section></div>';update()
}
function notifyInput(){const el=document.querySelector<HTMLElement>('.storyPress');if(el&&!matchMedia('(prefers-reduced-motion: reduce)').matches)el.animate([{boxShadow:'0 0 0 3px #6ed9ff',filter:'brightness(1.1)'},{boxShadow:'0 0 0 0 transparent',filter:'none'}],{duration:175})}
let audio:AudioContext|null=null,airTimer=0
function stopAir(){clearTimeout(airTimer);if(audio){void audio.close().catch(()=>{});audio=null}document.querySelector('.aircheck.onAir')?.classList.remove('onAir')}
function playAir(){stopAir();const card=document.querySelector('.aircheck');if(!card)return
 card.classList.add('onAir')
 try{audio=new AudioContext();const ctx=audio;void ctx.resume().catch(()=>{});[523.25,659.25,783.99].forEach((hz,j)=>{const tone=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+.025+j*.18;tone.type='sine';tone.frequency.value=hz;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.045,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+.26);tone.connect(gain);gain.connect(ctx.destination);tone.start(t);tone.stop(t+.28)})}catch{/* 字幕保留，无音频设备仍可读 */}
 airTimer=window.setTimeout(stopAir,1050)}
function change(a:string){if(a==='replay'){playAir();return}stopAir()
 if(a==='close'||a==='cancel'){close();return}
 if(a==='temp'){g=start();offline=true;broken=false;close();render();return}
 if(broken)return
 if(a.startsWith('svc:')){
  const [,line,area,s,k]=a.split(':')
  if(outside()||campus||Number(line)!==g.line||Number(area)!==W().area||!offered(W(),B(),s,k))return
  if(k==='map'){remember();campus={b:B(),pick:W().area,invite:false,source:modal||'base'};close();render();return}
  a=({contacts:'contacts',park:'park',story:'begin',post:W().posted?'board':'post'} as Record<string,string>)[k]??k
 }
 if(/^(spot:|person\d|history$|bag$|store$|use$|summary$|record$|sample$|resource$|board$|restart$|ledger$)/.test(a)){if(!outside())remember();open(a);return}
 if(a==='atlas'){if(!outside())remember();campus=null;previewOnLine=false;close();star=true;atlas.resetMap(g.line??g.preview);render();return}
 if(star){
  if(a==='home'){star=false;g.outside='lobby'}
  else if(a==='center')return atlas.center()
  else if(a==='minus'||a==='plus')return atlas.zoom(a==='plus'?1.2:1/1.2)
  else if(a.startsWith('node'))atlas.select(Number(a.slice(-1)))
  else if(a==='sub'||a==='up')atlas.deeper()
  else if(a==='unlock'){if(g.w.some(x=>x.posted))g.link=true}
  else if(a==='enter'){const n=atlas.destination();if(!g.w[n])return;const gain=visit(g,n);star=false;if(gain)say('停放期间到账 '+gain+' '+units[n])}
  else return
  save();render();return
 }
 if(a==='overview'){remember();g.preview=B();previewOnLine=true;render();return}
 if(g.line===null||previewOnLine){
  if(a==='resumeWorld'){const n=g.preview,gain=visit(g,n);previewOnLine=false;if(gain)say('停放期间到账 '+gain+' '+units[n])}
  else if(a==='lobby'&&g.line===null)g.outside='lobby'
  else if(a.startsWith('preview:')&&g.line===null){const n=Number(a.slice(8));if(!g.w[n])return;g.preview=n;g.outside='overview'}
  else if(a.startsWith('confirmRestart:')&&modal==='restart'){restart(g,Number(a.slice('confirmRestart:'.length)));close()}
  else return
  save();render();return
 }
 const w=W(),b=B(),count=w.messages.length
 if(a==='cancelMap'&&campus){const source=campus.source;campus=null;render();if(source.startsWith('spot:'))open(source);return}
 if(a==='localmap'||a==='meetPreview'||/^route[01]$/.test(a)){remember()
  if(campus){if(/^route/.test(a))campus.pick=Number(a.slice(-1))}
  else campus={b,pick:a==='meetPreview'?1:a.startsWith('route')?Number(a.slice(-1)):w.area,invite:a==='meetPreview',source:modal||'base'}
  close();render();return}
 if(campus){
  if(campus.b!==g.line){campus=null;render();return}
  if(a==='travel'||a==='localServices'||a==='meet'){const c=campus;campus=null;if(a==='meet'){if(!c.invite||c.pick!==1||w.chats[0].arrived||!w.invited)return;act(g,'meet')}else{act(g,'area'+c.pick);w.contacts=false;w.mode=a==='travel'?'chat':'area'}w.anchor=-1;save();render();return}
  else if(/^area[01]$/.test(a)){campus.pick=Number(a.slice(-1));render();return}
  else if(a==='switch'||a.startsWith('dm')||a==='detail'){if(a==='switch')a='contacts';campus=null}
  else return
 }
 remember();close()
 const initialAnchor=w.anchor
 if(a==='park'){park(g);save();render();return}
 if(a==='switch'||a==='contacts'||/^dm[0-2]$/.test(a)){w.contacts=a==='switch'?!w.contacts:true;if(a.startsWith('dm'))w.student=Number(a.slice(-1));if(w.contacts&&stream().anchor<0)stream().unread=0}
 else if(a==='detail'){w.contacts=false;w.mode=w.mode==='area'?'chat':'area'}
 else if(/^area[01]$/.test(a)){w.contacts=false;act(g,a);w.areaScroll=0}
 else if(a==='begin'||a==='daily'){if(!active(w)&&!begin(w,b))return;w.contacts=false;w.work=true;w.mode='chat';w.anchor=-1}
 else if(a.startsWith('press:')||a.startsWith('pick:')){
  const [kind,token,j]=a.split(':');if(!advance(w,b,token,kind==='pick'?Number(j):undefined))return
  const p=prompt(w)
  if(w.messages.length===count&&p?.s.done&&kind==='press'){
   const el=document.querySelector<HTMLButtonElement>('.storyPress')
   if(el){el.dataset.act='press:'+p.token;el.querySelector('.tally')!.textContent=p.s.done+' / '+p.s.total;(el.querySelector('.inputMeter') as HTMLElement).style.width=p.s.done/p.s.total*100+'%';save();notifyInput();return}
  }
  w.anchor=-1
 }else if(a==='toggle'||a==='resume'){w.work=a==='toggle'?!w.work:false;w.mode='chat'}
 else if(a==='task'||a==='choice'){w.mode='chat';w.contacts=false;w.work=false;render();const f=$('flow'),el=f?.querySelector<HTMLElement>('.'+a);if(el){f.scrollTop=el.offsetTop-16;anchor()};save();return}
 else if(a==='latest'){stream().anchor=-1;stream().unread=0;const f=$('flow');if(f)f.scrollTop=f.scrollHeight}
 else if(a.startsWith('jump')){const j=Number(a.slice(4)),f=$('flow');if(f?.children[j]){f.scrollTop=(f.children[j] as HTMLElement).offsetTop-10;anchor()}}
 else if(a==='fac'||a==='enh'){w.tab=Number(a==='enh');w.rightScroll=0}
 else if(a.startsWith('batch'))w.batch=Number(a.slice(5))
 else if(a==='arrived')return say('已在校门口见过阿遥')
 else{
  if(a.startsWith('job:')){if(Number(a.slice(4))!==w.step)return;a='step'}
  if(a.startsWith('buy')&&!spots(w,b).some(s=>s.index===Number(a.slice(-1))))return
  if(a==='step'&&w.area!==0)return
  const result=act(g,a);if(result)say(result)
  if(a==='tune'){w.mode='chat';w.contacts=false;w.anchor=-1}
  if(a==='go'||a==='later'){w.work=true;w.mode='chat'}
  if(a==='take'||a==='step'){w.work=false;w.anchor=-1}
  if(a==='shop')open('bag');if(a==='join')open('person0')
 }
 if(initialAnchor>=0&&w.anchor>=0)w.unread+=Math.max(0,w.messages.length-count)
 save();render();if(a==='tune'){const f=$('flow'),card=f?.querySelector<HTMLElement>('.aircheck');if(card){card.scrollIntoView({block:'nearest'});playAir()}}if(a.startsWith('press:'))notifyInput()
}
let last='',at=0,barrier={x:-9999,y:-9999,until:0}
document.addEventListener('click',e=>{const t=e.target as Element;if(t.classList.contains('shade')&&!broken)return close()
 const el=t.closest<HTMLElement>('[data-act]');if(!el||!el.isConnected||modal&&!el.closest('#overlay')||(el as HTMLButtonElement).disabled)return
 const a=el.dataset.act!,group=a.startsWith('press:')?a.split('-').slice(0,-1).join('-'):a.startsWith('job:')?'job':a,n=performance.now()
 if(e.detail>0&&n<barrier.until&&Math.hypot(e.clientX-barrier.x,e.clientY-barrier.y)<12)return
 if(e.detail>0&&a.startsWith('press:')&&!outside()){const p=prompt(W());if(p&&p.s.done+1===p.s.total)barrier={x:e.clientX,y:e.clientY,until:n+240}}
 if(e.detail>1&&group!==last&&n-at<380)return
 last=group;at=n;change(a)})
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||broken)return;if(modal)close();else if(star)change('home');else if(campus)change('cancelMap');else if(previewOnLine)change('resumeWorld')})
function settleLive(){if(g.line!==null)return settle(W());return 0}
function resume(){const gain=settleLive();save();update();if(gain)say('离开期间到账 '+num(gain))}
document.addEventListener('visibilitychange',()=>{if(document.hidden){settleLive();remember();save()}else resume()})
window.addEventListener('pagehide',()=>{stopAir();settleLive();remember();save()})
setInterval(()=>{if(!document.hidden){const gain=settleLive();if(gain)save();update()}},500)
render();if(broken)open('broken');else{resume();if(fromOld)say('已另存新版进度；旧记录和原始存档均保留')}
