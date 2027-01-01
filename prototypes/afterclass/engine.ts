import {districts,districtFor} from './area-districts'
import {catalogFor} from './roaming-catalog'
import {migrateOpportunities} from './roaming-memories'
import {freshRoam,resumable,enterRoam,parkRoam} from './roaming'
import {type Session,active,answerClue} from './stories'
export const key='ac.prototype.daylight.v3'
export const oldKey='ac.prototype.daylight.v2'
export const worlds=['照常放课','停课那天']
export const SCHALE=2
export const places=['广播室','校门口','夏莱',...districts.map(d=>d.name)]
export const presentStudents=(area:number)=>area===0?[0,2]:area===1?[1,0]:[...districtFor(area)?.students??[]]
export const names=['阿遥','千禾','小满']
export const units=['校刊','电量']
export const facilities=[['油印机','速印机','轮转印刷机'],['蓄电机','光伏阵列','供电站']]
export type Emotion='sweat'|'gloom'|'joy'|'love'|'question'|'tremble'|'bow'
export type DialogueLine=[who:number,text:string,emotion?:Emotion]
export type ChoiceReceipt={title:string;labels:string[];selected:number;disabledReasons?:string[]}
export type Msg={checkOpponent?:import('./roaming-check').CheckOpponent;checkCard?:import('./roaming-check').CheckCardLine;check?:import('./roaming-check').Check;choiceReceipt?:ChoiceReceipt;encounterSide?:'team'|'enemy';interaction?:import('./roaming-challenge').InteractionLine;who:number,text:string,kind:string,emotion?:Emotion,roamLine?:number,roamStat?:number;roamGrowth?:import('./roaming').GrowthFeedback}
export const msg=(who:number,text:string,kind=''):Msg=>({who,text,kind})
export function social(b:boolean){
 const greetings=b?[
 ['我找到一沓去年的值班表。','今天要不要给未来的我们留句话？'],
 ['校门口的钟停了。','我该把它调到几点？'],
 ['收到吗？这里是小满。','今天没人在学校，我能试播一句吗？']
 ]:[
 ['老师，校样的页脚还空着一格。','如果是您，会在那儿写什么？'],
 ['校门口的风也太大了！','我用什么压住这叠校刊好呢？'],
 ['今天的最后一次广播还剩十秒。','老师，能借我一句结束语吗？']
 ]
 return {contacts:false,student:0,invited:false,
  tasks:[{round:0,step:0},{round:0,step:0}],
  chats:greetings.map((pair,j)=>({messages:[msg(-1,'放学后 · 私人会话','area'),...pair.map(t=>msg(j,t))],
   unread:0,offset:0,anchor:-1,reply:-1,arrived:false,photo:0}))}
}
export const roles=['校刊校对','校门值日生','广播社成员']
export const topics=[
 [
 [['明天见。','明天的读者就会以为，这是昨天的我们写给他的。好喜欢！'],['留给读者写吧。','那我在旁边画一支小小的铅笔，提醒他们。']],
 [['拿我的笔记本。','……老师，您的笔记本也一起飞走了！我去捡！'],['把校刊折成小帐篷。','第一排已经站好了。现在像一座纸做的城市。']],
 [['祝大家一路顺风。','收到！最后两秒，我会留给窗外的风声。'],['话筒交给你。','那……今天辛苦了，老师。这句只说给您听。']]
 ],[
 [['明天记得带伞。','我还画了一朵云。明年的我能看懂吧？'],['给未来的我放个假。','批准！我替未来的老师签字了。']],
 [['就停在放学时吧。','那每天路过，都像刚刚听完铃声。'],['对一下你的手表。','竟然只慢了两分钟。等等，我手表也停了。']],
 [['试试看。','喂喂——操场的回声比我慢半拍耶！'],['我当第一个听众。','这里是只为一位听众开播的午后电台。']]
 ]]
// Capture the seed once. Reopening the same save never rolls a fresh world.
const roamSeed=(line:number,time:number)=>(Math.trunc(time)^(line?0x265ea:0x5ca1e))>>>0
function world(b:boolean,time:number){
 const messages=b?[
 msg(-1,'停课通知 · 广播室','area'),msg(2,'老师，今天学校停课了。可校门口还有人在等通知。'),
 msg(0,'公告牌的电源也断了，需要 20 格电才能重新点亮。'),
 msg(3,'收到。我来想办法。'),msg(2,'我把应急电台搬来了，要先试试线路吗？'),msg(2,'线路检查','task')
 ]:[
 msg(-1,'放学后 · 广播室','area'),msg(1,'老师，下午好！今天的校刊已经排好版啦。'),
 msg(0,'等一下，最后一页的社团名单好像有点问题……'),
 msg(3,'把校样发给我吧。'),msg(0,'那就拜托老师了！印好以后，记得给校门口送去 20 份。'),msg(0,'放学后的校样','task')]
 return {...social(b),roam:freshRoam(roamSeed(Number(b),time),Number(b)),chatter:undefined as {id:string;next:number;done:number;collect:boolean}[]|undefined,mode:'chat' as 'area'|'chat',sessions:places.map(():Session|null=>null),serial:0,facts:[] as string[],seen:[] as string[],lost:0,protocol:false,started:!b,tab:0,areaScroll:0,rightScroll:0,leftScroll:0,stock:0,machines:[1,0,0],batch:1,time,fraction:0,area:0,step:-1,answer:'',posted:false,
 coins:0,member:false,item:false,trained:false,messages,anchor:-1,offset:0,unread:0,work:true,met:[false,false,false]}
}
export type World=ReturnType<typeof world>
export function start(now=Date.now()){
 return {line:0 as number|null,w:[world(false,now),world(true,now)],recent:[0],outside:'overview' as 'overview'|'lobby',preview:0,link:false,summary:false}
}
export type Game=ReturnType<typeof start>
export const rate=(w:World)=>w.machines.reduce((v,n,j)=>v+n*[1,6,25][j],0)
export function settle(w:World,now=Date.now()){
 if(!w.started)return 0
 const v=Math.max(0,now-w.time)*rate(w)/1000+w.fraction
 w.time=Math.max(w.time,now)
 const gain=Math.floor(v+1e-9)
 w.fraction=Math.max(0,v-gain)
 w.stock+=gain
 return gain
}
export function estimate(w:World,now=Date.now()){return w.started?Math.floor(Math.max(0,now-w.time)*rate(w)/1000+w.fraction):0}
export function park(g:Game,now=Date.now()){
 if(g.line===null)return false
 const b=g.line;settle(g.w[b],now);g.line=null;g.preview=b;g.outside='overview';return true
}
export function visit(g:Game,line:number,now=Date.now()){
 if(!g.w[line]||g.line===line)return 0
 if(g.line!==null)park(g,now)
 const w=g.w[line];if(!w.started){w.time=now;w.started=true}
 g.line=g.preview=line;g.recent=[line,...g.recent.filter(n=>n!==line)]
 return settle(w,now)
}
export function restart(g:Game,line:number,now=Date.now()){
 if(g.line!==null||g.preview!==line||!g.w[line])return false
 g.w[line]=world(!!line,now);g.w[line].started=false;return true
}
export function restore(raw:string,legacy=false):Game{
 const data=JSON.parse(raw),fresh=start()
 if(!(data.line===null||[0,1].includes(data.line))||!Array.isArray(data.w)||data.w.length!==2)throw Error('存档格式不可读')
 for(const [b,x] of data.w.entries()){
  if(!Array.isArray(x.messages)||!Array.isArray(x.machines)||x.machines.length!==3||!Number.isFinite(x.time)||!Number.isFinite(x.stock))throw Error('世界记录不完整')
  const w=Object.assign(fresh.w[b],x)
  if(x.roam===undefined)w.roam=freshRoam(roamSeed(b,x.time),b)
  if(w.roam&&typeof w.roam==='object'){const hadOpportunities=Object.hasOwn(w.roam,'opportunities');w.roam={...freshRoam(roamSeed(b,x.time),b),...w.roam};if(!hadOpportunities)delete w.roam.opportunities;if(w.roam.session){
   const session=w.roam.session;session.joined??={}
   const scene=session.scene,site=scene&&catalogFor(session.profile)?.sites.get(scene.relation)
   if(scene&&site&&scene.capacity===undefined){
    scene.capacity=site.energy;scene.energy=Math.min(scene.energy??site.energy,site.energy)
    if(site.amenities)scene.amenities=[...site.amenities]
    if(site.checkBonus)scene.checkBonus=[...site.checkBonus]
   }
  }}
  if(!resumable(w.roam))throw Error('漫游记录不可读，原存档已保留')
  migrateOpportunities(w.roam)
  if(!Number.isInteger(w.area)||!places[w.area]||!Array.isArray(w.sessions)||(w.chatter!==undefined&&!Array.isArray(w.chatter)))throw Error('区域记录不可读')
  while(w.sessions.length<places.length)w.sessions.push(null)
  if(legacy){w.sessions=places.map(()=>null);w.work=false;w.started=true;w.protocol=!!x.boost
   if(x.boost)w.facts.push('旧强化已换成远程联络协议')
   w.messages.push(msg(-1,'旧版记录已保留。原四步日常换为新故事，从开头读；已有库存、设备和聊天不变。','notice'))
  }
 }
 return Object.assign(fresh,{line:data.line,preview:data.preview??data.line??0,outside:data.outside??'overview',recent:data.recent??[data.line??0],link:!!data.link,summary:!!data.summary})
}
export function quote(w:World,j:number){
 let price=0,n=0
 while(!w.batch||n<w.batch){
  const next=Math.ceil([8,60,320][j]*1.18**(w.machines[j]+n))
  if(!w.batch&&next+price>w.stock)return {price:n?price:next,n}
  price+=next;n++
 }
 return {price,n}
}
export function status(w:World,b:number){
 if(w.step<0)return b?'接取线路检查':'接过校样'
 if(w.step<5)return (b?'检查线路':'校对一页')+'　'+w.step+'/5'
 if(!w.answer)return '回应邀请'
 return w.posted?'已完成':b?'点亮公告牌':'送出校刊'
}
export function act(g:Game,a:string,now=Date.now()){
 if(g.line===null)return ''
 const b=g.line,w=g.w[b],m=w.messages
 const add=(who:number,text:string,kind='')=>m.push(msg(who,text,kind))
 settle(w,now)
 if(a==='take'&&w.area===0&&w.step<0){
  w.step=0;w.work=false;add(3,b?'我来检查线路。':'好，我来校对。')
 }else if(a==='step'&&w.area===0&&w.step>=0&&w.step<5){
  w.step++

  if(w.step===5){add(b?2:0,b?'线路通了！听见了吗，老师？':'名单改好啦！以后我们就不会轮错班了。');add(b?2:0,'现在就去校门口吗？','choice')}
 }else if((a==='later'||a==='go')&&w.step===5&&!w.answer){
  w.answer=a;m.push({...msg(3,a==='later'?'我晚点再去。':'走吧。'),choiceReceipt:{title:'准备出发了吗？',labels:['稍后再去','现在出发'],selected:a==='later'?0:1}})
  if(a==='go')act(g,'area1',now)
 }else if(/^area[0-5]$/.test(a)){
  const n=Number(a.slice(-1))
  if(n!==w.area){if(w.area===SCHALE)delete w.roam.returnArea;parkRoam(w.roam);w.area=n;if(n===SCHALE&&w.roam.optIn)enterRoam(w.roam,w.roam.preferred??(w.roam.season?'灯市':'放课'));add(-1,'来到'+places[n],'area')
   if(n===SCHALE)add(-1,'办公室里留着一份放课后的散步手记。','notice');else if(districtFor(n))add(-1,districtFor(n)!.description[b],'notice');else add(b?2:1,n===1?(w.posted?'谢谢老师，今天的事都办好了。':b?'接上 20 格电，大家就能看到通知了。':'送到这里的 20 份校刊，我来分发！'):'回来啦！电台还开着。')}
 }else if(a==='collect'&&w.area===0){w.stock+=2;return b?'收起两格备用电':'取出两份校样'
 }else if(a==='clue'){if(answerClue(w))return '广播室 · 可以收听试播了'
 }else if(a==='inspect'&&w.area===1&&w.lost===0){w.lost=1;add(1,b?'这是电台的备用钥匙！钥匙环上还挂着蓝绳。':'夹子上有一只倒立的猫。这是谁的校样夹？')
 }else if(a==='returnFound'&&w.area===1&&w.lost===1){w.lost=2;add(b?2:0,b?'我正找它。今天终于不用从侧门进去了！':'是我的！我把号码写在夹子背面，下次就好找了。')
 }else if(a==='tune'&&w.area===0&&w.facts.includes('radio')){if(!w.facts.includes('tuned')){w.facts.push('tuned');add(2,b?'这里是停课日的午后电台。今天，站牌下的灯也收得到。':w.facts.includes('heard-clue')?'喂喂。谢谢走廊尽头的阿遥。还有，一直在听的老师。':'试播第一句：老师，下次也请您来按这个蓝开关。','aircheck')}return '正在收听 · 十秒钟的电台'
 }else if((a==='reply0'||a==='reply1')&&w.contacts){
  const j=w.student,c=w.chats[j]
  if(c.reply<0){
   c.reply=Number(a.slice(-1))
   const [answer,result]=topics[b][j][c.reply]
   c.messages.push({...msg(3,answer,'response'),choiceReceipt:{title:'如何回复？',labels:topics[b][j].map(t=>t[0]),selected:c.reply}},msg(j,result))
   c.anchor=-1;c.unread=0
   return names[j]+' · 默契 +1'
  }
 }else if(a==='photo'&&w.contacts){
  const j=w.student,c=w.chats[j]
  if(c.reply<0||c.photo>=3)return ''
  c.photo++
  if(c.photo===1)c.messages.push(msg(3,'来拍一张今天的纪念贴纸吧！'))
  if(c.photo===2)c.messages.push(msg(j,['等下，头发上是不是还粘着纸屑？','您倒数的时候，能不能慢一点？','我对着镜头比个耳朵，可以吧？'][j]))
  if(c.photo===3){
   c.messages.push(msg(j,['校样的秘密','风里的约定','十秒钟的电台'][j],'photo'),msg(j,['好啦，这一张留给老师。','咦？我还没数到三呢！','以后每次开播前，我都要看一眼。'][j]))
   c.anchor=-1;c.unread=0
   return '纪念贴纸已收录 · 默契 +1'
  }
 }else if(a==='meet'&&w.invited&&!w.chats[0].arrived){
  const c=w.chats[0];c.arrived=true;c.messages.push(msg(3,'我到啦。'),msg(0,'看见您了！我在这边！'))
  w.contacts=false;act(g,'area1',now);w.mode='chat'
  add(0,'老师，这边！我给您留了个位置。')
 }else if(/^buy[012]$/.test(a)){
  const j=Number(a.slice(-1)),{price,n}=quote(w,j)
  if(!n||price>w.stock)return '还差 '+(price-w.stock)+' '+units[b]
  w.stock-=price;w.machines[j]+=n
  if(w.machines[j]===n)add(0,(j?facilities[b][j]:b?'应急电台':'校刊编辑台')+'开始运转了！'+(b?'要看看电表吗？':'要看看成品吗？'),'sample')
  return '−'+price+'　产量 +'+n*[1,6,25][j]+'/s'
 }else if(a==='protocol'&&!w.protocol){if(w.stock<12)return '还差 '+(12-w.stock)+' '+units[b];w.stock-=12;w.protocol=true;add(1,'校门值班亭也接通了。以后在这里就能签退。');return '值班亭已接入远程联络'
 }else if(a==='post'&&w.area===1&&!w.posted){
  if(w.stock<20)return '还差 '+(20-w.stock)+' '+units[b]
  w.stock-=20;w.coins+=3;w.posted=true
  add(-1,(b?'公告牌已点亮':'已送出 20 份校刊')+'　·　社章 +3','notice')
  add(b?2:1,b?'屏幕亮了！大家可以放心回家了。':'收到！啊，阿遥说也想来帮忙。')
  if(g.w.every(x=>x.posted)&&!g.summary){g.summary=true;add(-1,'两条线的放学小结','summary')}
 }else if(a==='join'&&!w.member&&w.coins){
  w.coins--;w.member=true;add(0,b?'今天我来值守电台！':'校刊社新社员阿遥，报到！')
 }else if(a==='shop'&&!w.item&&!w.trained&&w.coins){w.item=true;w.coins--;return '已放入书包'}
 else if(a==='train'&&w.member&&w.item&&!w.trained){
  w.trained=true;w.item=false;add(0,b?'值班本写好了。最后一盏灯，就由我来关吧。':'末页已经校好了。老师，我给您留了一行。','trained')
 }else if(a==='unlock'&&!g.link&&g.w.some(x=>x.posted)){g.link=true;return '共用联络簿已开启'}
 return ''
}
