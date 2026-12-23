import {act,episode,topics,roles,social,start,quote,visit,settle,key,status,rate,worlds,places,units,names,facilities,type Msg} from './engine'
import {avatar,item,icon as i,skyline,logo} from './art'
import * as atlas from './atlas'
const $=(id:string)=>document.getElementById(id)!
let g=start(),offline=false,broken=false,map=false,modal='',tab=0
try{
 const raw=localStorage.getItem(key)
 if(raw){
  const d=JSON.parse(raw)
  if([0,1].includes(d.line)&&d.w.length===2&&d.w.every((v:any)=>Array.isArray(v.messages)&&v.machines.length===3&&Number.isFinite(v.time))){g=d;g.w.forEach((w,j)=>{if(!w.chats)Object.assign(w,social(!!j));w.chats.forEach(c=>c.photo??=0)})}
  else broken=true
 }
}catch(e){if(e instanceof SyntaxError)broken=true;else offline=true}
const W=()=>g.w[g.line],num=(n:number)=>n.toLocaleString('en-US')
const btn=(a:string,t:string,c='',title='')=>`<button data-act="${a}" class="${c}" ${title?'title="'+title+'" aria-label="'+title+'"':''}>${t}</button>`
const primary=(a:string,t:string)=>btn(a,t+i('arrow'),'primary')
let timer=0
function say(t:string){
 if(!t)return
 $('toast').textContent=t;$('toast').className='show'
 clearTimeout(timer);timer=window.setTimeout(()=>$('toast').className='',1900)
}
function save(){
 if(!offline&&!broken)try{localStorage.setItem(key,JSON.stringify(g))}catch{offline=true;say('仅本页有效')}
}
function stream(){
 const w=W()
 return w.contacts?w.chats[w.student]:w
}
function hero(){
 const w=W(),count=w.chats.reduce((v,c)=>v+c.unread,0)
 const label=w.contacts?'返回区域':'通讯录'
 const base=skyline+'<small>'+worlds[g.line]+'　/　0'+(g.line+1)+'</small>'
 return '<div class="heroWrap">'+(w.contacts?'<div class="banner socialBanner">'+base+'<h2>通讯录</h2></div>':
 btn('detail',base+'<h2>'+places[w.area]+i('right')+'</h2>','banner','区域详情'))+
 btn('switch',i(w.contacts?'back':'people')+label+(!w.contacts&&count?'<b>'+count+'</b>':''),'corner',label)+'</div>'
}
const bio=[
 ['会在校样背面画猫，擅长发现倒着装订的末页。','值班本记得比谁都仔细，尤其是每盏灯熄灭的时间。'],
 ['总在校门口等最后一位同学。风大时请帮她按住帽子。','手表慢了两分钟，照样每天第一个到校。'],
 ['能把十秒钟的广播说成只给一个人的晚安。','停课也会来试音，听众有时只有操场的回声。']
]
function roster(){
 const w=W()
 return `<aside class="panel left">${hero()}<div class="side roster"><h3>我的联系人　03</h3>
 ${w.chats.map((c,j)=>btn('dm'+j,avatar(j)+'<div><b>'+names[j]+'</b><small>'+c.messages[c.messages.length-1].text+'</small></div>'+(c.unread?'<em>'+c.unread+'</em>':''),'contact '+(j===w.student?'active':''))).join('')}
 <div class="letters">${i('mail')}<strong>放学后的约定</strong><p>${w.chats[0].arrived?'已经和阿遥在校门口碰面了。':w.invited?'阿遥正在校门口等你。':'完成一件区域日常，看看谁会给你来信。'}</p>${w.invited&&!w.chats[0].arrived?btn('dm0','查看来信'+i('right')):''}</div></div></aside>`
}
function profile(){
 const b=g.line,w=W(),n=w.student,c=w.chats[n],v=Number(c.reply>=0)+Number(c.photo===3)+Number(n===0?w.trained:w.tasks[n===1?1:0].round>0)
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
 const replies=c.reply<0?topics[g.line][n].map((t,j)=>btn('reply'+j,t[0],j?'secondary':'primary')).join(''):
 photo+(n===0&&w.invited&&!c.arrived?primary('meetPreview','查看赴约地点'):btn('switch',i('back')+'回到区域会话','secondary'))
 return `<section class="chat panel private tone${n}"><div class="chatTitle">${i('mail')}<b>${names[n]}</b><span>个人聊天空间</span>${btn('history',i('list'),'','会话记录')}</div>
 <div id="flow" role="log">${c.messages.map(message).join('')}</div><div id="unread"></div><div class="actions">${replies}</div></section>`
}
let picked=0,invite=false
function areaView(id:string){
 const w=W(),b=g.line,j=w.area
 const about=b?['停课日的电台还在值守。和小满一起找回信号。','公告牌需要 20 格电，等车的人还没收到停课通知。']:['广播声刚停，校刊社已经搬来了下一箱校样。','放学的队伍经过这里。值日生正在收取今天的校刊。']
 if(id==='detail'){
  const row=(a:string,k:string,l:string,r:string)=>btn(a,i(k)+'<b>'+l+'</b><span>'+r+'</span>'+i('right'),'service')
  return `<div class="areaIntro">${skyline}<small>${worlds[b]}　/　区域详情</small><h2>${places[j]}</h2></div>
  <p>${w.posted&&j?'今天的任务已经完成，大家正在等末班车。':about[j]}</p>
  <h3>在场学生</h3><div class="attend">${(j?[1,0]:[0,2]).map(k=>btn('dm'+k,avatar(k)+names[k])).join('')}</div>
  <h3>可参与的事</h3>
  ${row('daily','star',episode(w,b).title,episode(w,b).step+' / 4')}
  ${j?(w.posted?row('board','paper',b?'读公告牌':'查看已送校刊','已完成'):row('post','paper',b?'点亮公告牌':'交付校刊','<span id="need"></span>')):row('task','mail',jobName(),status(w,b))+row('devices','bolt','生产设施','每秒 +'+rate(w))}
  ${primary('localmap','查看区域地图')}`
 }
 return `<div class="localTitle">${btn('routeBack',i('back')+'返回')}${worlds[b]} · 校园地图</div>
 <div class="campus">
 <svg viewBox="0 0 600 260" preserveAspectRatio="none"><path d="M-20 185L620 40M120 -10L300 270M390 275L550 -12" stroke="white" stroke-width="19" fill="none"/><path d="M115 81L304 138 475 176" stroke="#2781ed" stroke-width="5" stroke-dasharray="8 6" fill="none"/></svg>
 <span>连廊</span>${places.map((n,k)=>btn('route'+k,i(k?'gate':'mic')+n+(k===j?'<small>当前</small>':''),'stop stop'+k+(k===picked?' picked':''))).join('')}</div>
 <h3>${places[picked]} · ${picked===j?'当前位置':'经连廊可达'}</h3>
 <p>${picked&&w.posted?'校门口的交付已经完成。':about[picked]}</p>
 ${invite&&picked===1?primary('meet',w.area?'确认见面':'去校门口赴约'):primary('travel',picked===j?(w.contacts?'回到区域':'查看本地服务'):'前往'+places[picked])}`
}

function anchor(){
 const f=$('flow'),w=stream()
 if(!f||map)return
 if(f.scrollTop+f.clientHeight>=f.scrollHeight-6){w.anchor=-1;w.unread=0}
 else{
  const first=Array.from(f.children).find(v=>(v as HTMLElement).offsetTop+v.clientHeight>f.scrollTop) as HTMLElement
  if(first){w.anchor=Number(first.dataset.idx);w.offset=f.scrollTop-first.offsetTop}
 }
 unread()
}
function unread(){
 const w=stream()
 $('unread').innerHTML=w.anchor<0?'':btn('latest',(w.unread?'下方 '+w.unread+' 条':'回到最新')+i('down'))
}
function header(){
 const b=g.line
 return `<header><div class="brand">${logo}Arona<span>Clicker</span></div>
 <div class="topStats">${btn('resource',i(b?'bolt':'paper')+units[b]+' <b id="stock"></b><strong id="speed"></strong>')}${btn('person0',i('coin')+' 社章 <b>'+W().coins+'</b>')}</div>
 <div class="tools">${map?btn('home',i('back')+'返回游戏','mapBtn'):btn('bag',i('bag')+'书包')+btn('store',i('shop')+'小卖部')+btn('settings',i('gear'),'','设置')+btn('atlas',i('graph')+'世界星图','mapBtn')}</div></header>`
}
function left(){
 const w=W(),b=g.line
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
const jobName=()=>g.line?'线路检查':'放学后的校样'
function message(m:Msg,index:number){
 const w=W(),j=m.who,b=g.line
 let html=''
 if(m.kind==='action')html='<div class="notice">'+i('star')+m.text+'</div>'
 else if(m.kind==='area'||m.kind==='notice')html='<div class="notice">'+i(m.kind==='area'?'pin':'check')+m.text+'</div>'
 else if(m.kind==='summary')html=btn('summary',i('star')+m.text+i('right'),'slip')
 else{
  let body='<div class="bubble">'+m.text+'</div>'
  if(m.kind==='task')body=btn(w.step<0?'take':w.step<5?'resume':'record',item(b?4:3)+
   '<div><small>互动委托</small><b>'+m.text+'</b><span>'+(w.step<0?'点击接取':w.step<5?'进行中　'+w.step+' / 5':'已完成　5 / 5')+'</span></div>'+i('right'),'quest')
  if(m.kind==='photo')body='<div class="sticker tone'+j+'">'+avatar(j)+'<b>✦ '+m.text+' ✦</b></div>'
  if(m.kind==='invite')body=btn(w.chats[0].arrived?'arrived':'meetPreview',i('pin')+'<div><small>校门口 · '+(w.chats[0].arrived?'已赴约':'放学邀约')+'</small><b>'+m.text+'</b></div>'+i('right'),'inviteCard')
  if(m.kind==='response')body='<div class="quote">回复 · '+stream().messages[2].text+'</div>'+body
  if(m.kind==='choice')body+='<div class="opts">'+(w.answer?'已回应':btn('go','现在出发')+btn('later','稍后再去'))+'</div>'
  if(m.kind==='sample')body+=btn('sample',b?'查看电表':'看看成品','minor')
  html=`<div class="msg ${j===3?'me':''}">${j===3?'':btn(w.contacts?'person'+j:'dm'+j,avatar(j),'av',names[j])}<div>${j===3||m.kind==='task'?'':'<strong>'+names[j]+'</strong>'}${body}</div></div>`
 }
 return '<article data-idx="'+index+'" class="'+m.kind+'">'+html+'</article>'
}
function actionRow(){
 const w=W(),b=g.line
 const chores=w.step<5&&!w.work
 const action=chores?w.step<0?'take':'step':w.step===5&&!w.answer&&!w.work?'choice':'tap'
 const ep=episode(w,b),label=action==='tap'?ep.verb+'　'+ep.step+'/4':status(w,b)
 return `<div class="actions">${btn('toggle',i(w.work?'chat':b?'bolt':'paper')+(w.answer?'委托记录':w.work?'回到委托':'区域日常'),'secondary')}
 ${w.area===1&&!w.posted?btn('post',(b?'点亮':'交付')+' −20','secondary'):''}
 ${primary(action,label)}</div>`
}
function chat(){
 return `<section class="chat panel"><div class="chatTitle">${i('chat')}<b>${places[W().area]}</b><span>区域会话</span>${btn('history',i('list'),'','会话记录')}</div>
 <div id="flow" role="log">${W().messages.map(message).join('')}</div><div id="unread"></div>${actionRow()}</section>`
}
function right(){
 const b=g.line,w=W(),ep=episode(w,b)
 return `<aside class="right panel"><div class="tabs">${btn('fac','生产设施',tab?'':'on')}${btn('enh','强化',tab?'on':'')}</div>
 <div class="economy"><div class="count">${i(b?'bolt':'paper')} ${units[b]}库存</div><div class="numbers"><b id="total"></b><strong id="ps"></strong></div>
 ${btn('tap','<div><small>区域日常　·　完成 +'+ep.reward+'</small><b>'+ep.title+'</b></div><em>'+ep.step+'/4</em><span>'+ep.verb+i('right')+'</span><progress max="4" value="'+ep.step+'"></progress>','manual')}</div>
 ${tab?btn('boost',item(4)+'<span><b>日常奖励 ×3</b><small>'+(w.boost?'已强化':'消耗 30 '+units[b])+'</small></span>','unit'):
 `<div class="batch">购买数量 ${[1,10,0].map(n=>btn('batch'+n,n?'×'+n:'MAX',w.batch===n?'on':'')).join('')}</div>
 ${facilities[b].map((name,j)=>btn('buy'+j,item(j)+'<span><b>'+name+'</b><small>每台 +'+[1,6,25][j]+'/s</small><strong id="cost'+j+'"></strong></span><em>×'+w.machines[j]+'</em>','unit')).join('')}`}
 <div class="goal"><b>${i('pin')}校门口 · ${b?'恢复供电':'校刊交付'}</b><span id="progress"></span><progress max="20" id="bar"></progress>
 ${btn(w.posted?'person0':w.area?'post':'area1',w.posted?'查看社员':w.area?'确认交付　−20':'前往校门口'+i('arrow'))}</div></aside>`
}
function update(){
 const w=W()
 $('stock').textContent=num(w.stock);$('speed').textContent='+'+rate(w)+'/s'
 if($('need'))$('need').textContent=w.stock>=20?'可交付 · −20':'还差 '+(20-w.stock)
 if(map||w.contacts)return
 $('total').textContent=num(w.stock);$('ps').textContent='+'+rate(w)+' /s'
 $('progress').textContent=w.posted?'完成':Math.min(20,w.stock)+' / 20'
 ;($('bar') as HTMLProgressElement).value=w.posted?20:w.stock
 if(!tab)w.machines.forEach((_,j)=>{
  const {n,price}=quote(w,j),el=$('cost'+j)
  el.textContent=(n&&price<=w.stock?'购买 '+n+' · '+num(price):'需 '+num(price)+' · 差 '+num(price-w.stock))
  el.parentElement!.parentElement!.classList.toggle('can',price<=w.stock)
  el.parentElement!.parentElement!.title=price<=w.stock?'余 '+num(w.stock-price)+'　产量 +'+n*[1,6,25][j]+'/s':'还差 '+num(price-w.stock)
 })
}
function render(){
 const w=stream(),l=$('leftScroll')?.scrollTop||0,r=document.querySelector('.right')?.scrollTop||0
 document.body.classList.toggle('b',!!g.line)
 $('app').innerHTML=header()+(map?atlas.mapView(g):'<div class="layout">'+(W().contacts?roster()+personal()+profile():left()+chat()+right())+'</div>')
 update()
 if(map){atlas.wireMap();return}
 const f=$('flow')
 const side=document.querySelector('.side')!;side.id='leftScroll';side.scrollTop=l
 document.querySelector('.right')!.scrollTop=r
 f.scrollTop=w.anchor===-1?f.scrollHeight:((f.children[w.anchor] as HTMLElement)?.offsetTop||0)+w.offset
 f.onscroll=()=>{if(f===$('flow')){anchor();save()}}
 unread()
}
function jump(kind:string){
 const f=$('flow'),el=f.querySelector('.'+kind) as HTMLElement
 if(!el)return
 f.scrollTop=el.offsetTop-20
 el.animate([{opacity:.35},{opacity:1}],{duration:400})
 anchor()
}

function close(){modal='';$('overlay').innerHTML=''}
function open(id:string){
 const b=g.line,w=W(),gift=b?'值班本':'校样',price=' · 1 社章'
 let title='',body=''
 modal=id
 if(id==='detail'||id==='localmap'){
  body=areaView(id)
 }else if(id==='board'){
  title=b?'公告牌':'校刊交付'
  body='<p>'+(b?'今日停课，返程车辆在校门外等候。':'20 份校刊已经发完。值日生在最后一页留了一颗小星星。')+'</p>'+primary('detail','返回区域详情')
 }else if(id.startsWith('person')){
  const j=Number(id.slice(-1))
  title=names[j]
  body='<div class="profile">'+avatar(j)+'<div><b>'+[b?'电台值守':'校刊校对','门口值日生','广播社成员'][j]+'</b><p>'+worlds[b]+'　·　'+(j===0&&w.member?'已入社':'附近学生')+'</p></div></div>'
  if(j===0)body+='<p>熟练度　'+Number(w.trained)+'　 /　 社章　'+w.coins+'</p>'+(w.member?w.trained?'<p>“下一次，也让我来帮忙吧！”</p>':primary(w.item?'bag':'store',w.item?'打开书包':'去买'+gift):w.coins?primary('join','邀请入社'+price):'<p>完成校门口的交付即可获得 3 枚社章。</p>')
  else body+='<p>'+ (j===1?'“校门口的事就交给我吧！”':'“收到，老师！”')+'</p>'+primary(j===1?'area1':'area0',j===1?'去校门口':'去广播室')
   if(!w.contacts)body+=primary('dm'+j,'发消息')
 }else if(id==='bag'||id==='store'||id==='use'){
  const store=id==='store'
  title=store?'小卖部':id==='bag'?'书包':'交给阿遥？'
  body='<div class="profile">'+item(3)+'<b>'+gift+'　× '+Number(store?!w.trained&&!w.item:w.item)+'</b></div><p>当前社章　'+w.coins+'　·　练习后熟练度 +1</p>'
  if(w.trained)body+='<p>阿遥已经完成今天的练习。</p>'
  else if(w.item)body+=!w.member?primary('person0','先邀请阿遥'):id==='use'?primary('train','确认练习'):primary('use','使用'+gift)
  else if(!store)body+=primary('store','去小卖部')
  else body+=w.coins?primary('shop','购买'+price):'<p>先完成校门口行动获得社章。</p>'
 }else if(id==='history'){
  title='会话记录';body=stream().messages.map((m,j)=>btn('jump'+j,(names[m.who]|| (m.who===3?'老师':'区域'))+'　'+m.text,'history')).join('')
 }else if(id==='settings'||id==='reset'||id==='broken'){
  title=id==='settings'?'设置与说明':broken?'原型进度读取失败':'清空两条线的进度？'
  body=id==='settings'?'<p>点左上角的通讯录切换整套三栏。区域日常有四步，做完才领报酬，右边设备自动生产。点击世界星图切换世界线。两线均完成交付即可查看放学小结。</p><p>'+(offline?'存储不可用，仅本页有效。':'进度自动保存在此浏览器。')+'</p>'+btn('reset','重新开始','secondary'):primary('erase','确认重新开始')+(broken?btn('temp','保留原档，仅本页试玩'):'')
 }else if(id==='summary'){
  title='放学小结';body=g.w.map((v,j)=>'<h3>'+worlds[j]+'</h3><p>'+[ '校刊已送达','公告牌已点亮'][j]+' · 自动产量 '+rate(v)+'/s'+(v.step===5?' · 委托完成':'')+(v.trained?' · 阿遥熟练度 +1':'')+'</p>').join('')+primary('close','继续放学后的时间')
 }else{
  title=id==='record'?jobName():b?'电量记录':'今日校刊'
  body='<div class="profile">'+item(b?4:3)+'<b>'+(id==='record'?'委托已完成　5 / 5':units[b]+' × '+num(w.stock))+'</b></div><p>'+ (id==='record'?'已经完成的互动可以回看，不能重复提交。':'每秒自动生产 '+rate(w)+'，本轮日常完成奖励 '+episode(w,b).reward+'。库存和设施只属于当前世界线。')+'</p>'+primary('close','返回')
 }
 $('overlay').innerHTML=`<div class="shade"><section role="dialog" class="panel modal ${id}">${broken?'':btn('close',i('close'),'x','关闭')}<h2>${title}</h2>${body}</section></div>`
 update()
}
function burst(e:MouseEvent,text:string){
 const el=document.createElement('b')
 el.className='burst';el.textContent=text
 el.style.left=e.clientX+'px';el.style.top=e.clientY+'px';$('fx').append(el)
 setTimeout(()=>el.remove(),750)
}
function change(a:string,e:MouseEvent){
 if(a==='close')return close()
 if(a==='erase'||a==='temp'){
  if(a==='temp')offline=true
  g=start();broken=false;map=false;tab=0;close();save();render();return
 }
 if(a==='arrived')return say('已在校门口见过阿遥')
 if(a==='detail'){invite=false;return open('detail')}
 if(a==='localmap'||a==='meetPreview'){invite=a==='meetPreview';picked=invite?1:W().area;return open('localmap')}
 if(a.startsWith('route')&&a!=='routeBack'){if(!modal)invite=false;picked=Number(a.slice(-1));return open('localmap')}
 if(a==='routeBack')return W().contacts?close():open('detail')
 if(a==='travel'){
  if(picked===W().area&&!W().contacts)return open('detail')
  a='area'+picked
 }
 if(a==='board')return open('board')
 if(/^(person\d|bag|store|use|history|settings|reset|summary|record|sample|resource)$/.test(a))return open(a)
 close()
 if(!map)anchor()
 let msg=''
 const w=W(),len=w.messages.length,previous=w.contacts
 if(a==='switch'||a.startsWith('dm')){
  w.contacts=a==='switch'?!w.contacts:true
  if(a!=='switch')w.student=Number(a.slice(-1))
  if(w.contacts&&stream().anchor<0)stream().unread=0
 }else if(a==='daily'){w.work=true;w.anchor=-1;w.unread=0}
 else if(a==='devices'){tab=0}
 else if(a.startsWith('area')){w.contacts=false;msg=act(g,a)}
 else if(a==='atlas'){map=true;atlas.resetMap(g.line)}
 else if(a==='home')map=false
 else if(a==='center')return atlas.center()
 else if(a==='minus'||a==='plus')return atlas.zoom(a==='plus'?1.2:1/1.2)
 else if(a.startsWith('node'))atlas.select(Number(a.slice(-1)))
 else if(a==='sub'||a==='up')atlas.deeper()
 else if(a==='enter'){
  const n=atlas.destination()
  if(n!==g.line){
   const gain=visit(g,n);tab=0
   say('进入'+worlds[n]+(gain?'　停放收益 +'+num(gain):''))
   $('app').animate([{opacity:.2,transform:'translateY(8px)'},{opacity:1,transform:'none'}],320)
  }
  map=false
 }else if(a==='latest'){stream().anchor=-1;stream().unread=0}
 else if(a.startsWith('jump')){
  const j=Number(a.slice(4));$('flow').scrollTop=($('flow').children[j] as HTMLElement).offsetTop-15;anchor();save();return
 }else if(a==='task'||a==='choice')return jump(a)
 else if(a==='resume'){w.work=false}
 else if(a==='toggle'){
  if(w.step===5&&w.answer)return open('record')
  w.work=!w.work
 }else if(a==='fac'||a==='enh')tab=Number(a==='enh')
 else if(a.startsWith('batch'))w.batch=Number(a.slice(5))
 else{
  msg=act(g,a)
  if(a==='tap'){const t=w.tasks[w.area];burst(e,msg||t.step+' / 4')}
  if(a==='step'&&w.step===5)w.work=false
  say(msg)
 }
 if(w.anchor>=0)w.unread+=w.messages.length-len
 if(a==='later'||a==='go')w.work=true
 save();render()
 if(previous!==w.contacts||a.startsWith('dm')){
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
   document.querySelectorAll('.layout>.panel').forEach((panel,j)=>panel.animate([{opacity:.32,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:210,delay:j*32,fill:'backwards'}))
 }
 if(a==='tap'&&msg&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  const end=$('flow').lastElementChild
  end?.previousElementSibling?.animate([{opacity:.2,transform:'translateY(8px)'},{opacity:1,transform:'none'}],250)
 }
 if(a==='devices')document.querySelector('.unit')?.scrollIntoView({block:'nearest'})
 if(a==='shop')open('bag')
 if(a==='join')open('person0')
  if((a==='photo'&&msg)||(a==='tap'&&msg)||(a==='step'&&w.step===5)||['post','train','unlock','buy0','buy1','buy2'].includes(a)){
  if(!msg.startsWith('还差')&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   for(let n=0;n<9;n++){
    const bit=document.createElement('span')
    bit.style.cssText='position:fixed;z-index:12;pointer-events:none;left:'+e.clientX+'px;top:'+e.clientY+'px;color:'+['#18abe9','#ffb639','#5c8fff'][n%3]
    bit.textContent=n%2?'✦':'◆'
    $('fx').append(bit)
    const angle=Math.PI*2*n/9
    bit.animate([{opacity:1,transform:'scale(.4)'},{opacity:0,transform:'translate('+Math.cos(angle)*78+'px,'+(Math.sin(angle)*58-30)+'px) rotate(90deg)'}],{duration:600,easing:'ease-out',fill:'forwards'})
    setTimeout(()=>bit.remove(),650)
   }
  }
 }
 if(a==='step'||a==='take')burst(e,a==='step'?w.step+' / 5':'已接取')
 if((w.messages.length>len||a.startsWith('reply')||a==='photo')&&!map&&stream().anchor<0)$('flow').lastElementChild?.animate([{opacity:.1,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:250,delay:a==='tap'&&msg?260:0,fill:'backwards'})
}
let last='',time=0
document.addEventListener('click',e=>{
 const t=e.target as Element
 if(t.classList.contains('shade')&&!broken)return close()
 const el=t.closest<HTMLElement>('[data-act]')
 if(!el||modal&&!el.closest('#overlay'))return
 const a=el.dataset.act!
 const now=performance.now()
 if(a!==last&&now-time<260&&e.detail>1)return
 time=now;last=a
 change(a,e)
})
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||broken)return
 if(modal)close()
 else if(map){map=false;render()}
})
function resume(){
 const gain=settle(W())
 save();update()
 if(gain)say('离开期间已到账　+'+num(gain))
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){settle(W());save()}else resume()})
window.addEventListener('pagehide',()=>{if(!document.hidden)settle(W());save()})
setInterval(()=>{if(!document.hidden&&settle(W()))update()},200)
render()
if(broken)open('broken');else resume()



