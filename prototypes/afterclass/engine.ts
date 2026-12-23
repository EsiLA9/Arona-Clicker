export const key='ac.prototype.daylight.v2'
export const worlds=['照常放课','停课那天']
export const places=['广播室','校门口']
export const names=['阿遥','千禾','小满']
export const units=['校刊','电量']
export const facilities=[['油印机','速印机','轮转印刷机'],['蓄电机','光伏阵列','供电站']]
export type Msg={who:number,text:string,kind:string}
export const msg=(who:number,text:string,kind='')=>({who,text,kind})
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
export const episodes=[
 [
 [0,'把倒装的末页翻正','抽出样张','贴齐页码','翻转末页','合上封底','这页的社团照怎么全在倒立呀？','好了！现在大家终于都脚踏实地了。'],
 [2,'录一段校刊预告','摊开稿纸','试麦','举起提示牌','按下收录','“本期特辑，校长的……午睡？”老师，这句也要念吗？','一遍过！刚才那声笑也录进去了，别剪掉。']
 ],[
 [1,'救回被风吹走的校刊','追到栏杆边','拦住一张','收拢散页','夹紧纸角','左边！啊，不对，是老师的右边！','全都捡回来了。还有一张……是隔壁的便当单。'],
 [0,'为校刊盖上纪念印','挑出蓝印台','试压一张','对齐空白','轻轻压下','稍等，猫咪的尾巴要露在外面。','每一本都有猫爪了。最后一枚印在了我的手心。']
 ],[
 [2,'找回跑偏的频道','旋动调频钮','停在刻度线','压低杂音','接通信号','嘘……杂音里有个声音在报菜名。','是隔壁的午餐广播！我们的频道也接通了。'],
 [0,'修复断开的指示灯','打开外壳','找到松线','拧紧接头','合上开关','我来照着，老师您别动。','三盏都亮啦。留最小的那盏陪我们值班吧。']
 ],[
 [1,'让公告牌重新亮起','擦净光板','扶正支架','对准余晖','接好插头','再往右一点……老师，您的影子挡住了！','有电了！这点阳光够我们撑到末班车。'],
 [2,'为等车的人接上照明','取出延长线','绕开水洼','按紧接口','拉亮小灯','把灯往站牌挪一点吧，我看不清最后一行。','原来末班车还没走！等我一下！']
 ]]
export function episode(w:World,b:number){
 const t=w.tasks[w.area]
 const [who,title,...rest]=episodes[b*2+w.area][t.round%2]
 return {who:Number(who),title:String(title),verb:String(rest[t.step]),aside:String(rest[4]),ending:String(rest[5]),reward:(10+2*(t.round%2))*(w.boost?3:1),...t}
}
function world(b:boolean,time:number){
 const messages=b?[
 msg(-1,'停课通知 · 广播室','area'),msg(2,'老师，今天学校停课了。可校门口还有人在等通知。'),
 msg(0,'公告牌的电源也断了，需要 20 格电才能重新点亮。'),
 msg(3,'收到。我来想办法。'),msg(2,'我把应急电台搬来了，要先试试线路吗？'),msg(2,'线路检查','task')
 ]:[
 msg(-1,'放学后 · 广播室','area'),msg(1,'老师，下午好！今天的校刊已经排好版啦。'),
 msg(0,'等一下，最后一页的社团名单好像有点问题……'),
 msg(3,'把校样发给我吧。'),msg(0,'那就拜托老师了！印好以后，记得给校门口送去 20 份。'),msg(0,'放学后的校样','task')]
 return {...social(b),stock:0,machines:[0,0,0],batch:1,boost:false,time,fraction:0,area:0,step:-1,answer:'',posted:false,
 coins:0,member:false,item:false,trained:false,messages,anchor:-1,offset:0,unread:0,work:false,met:[false,false,false]}
}
export type World=ReturnType<typeof world>
export function start(now=Date.now()){
 return {line:0,w:[world(false,now),world(true,now)],link:false,summary:false}
}
export type Game=ReturnType<typeof start>
export const rate=(w:World)=>w.machines.reduce((v,n,j)=>v+n*[1,6,25][j],0)
export function settle(w:World,now=Date.now()){
 const v=Math.max(0,now-w.time)*rate(w)/1000+w.fraction
 w.time=Math.max(w.time,now)
 const gain=Math.floor(v+1e-9)
 w.fraction=Math.max(0,v-gain)
 w.stock+=gain
 return gain
}
export function visit(g:Game,line:number,now=Date.now()){
 if(g.line===line)return 0
 settle(g.w[g.line],now)
 g.line=line
 return settle(g.w[line],now)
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
 const b=g.line,w=g.w[b],m=w.messages
 const add=(who:number,text:string,kind='')=>m.push(msg(who,text,kind))
 settle(w,now)
 if(a==='take'&&w.step<0){
  w.step=0;w.work=false;add(3,b?'我来检查线路。':'好，我来校对。')
 }else if(a==='step'&&w.step>=0&&w.step<5){
  w.step++
  if(w.step===2)add(b?0:1,b?'电台的指示灯开始闪了！':'对了，今天值日的是我，不是阿遥哦。')
  if(w.step===5){w.stock+=10;add(b?2:0,b?'线路通了！听见了吗，老师？':'名单改好啦！以后我们就不会轮错班了。');add(-1,(b?'线路检查完成':'校样已确认')+' · '+units[b]+' +10','notice');add(b?2:0,'现在就去校门口吗？','choice')}
 }else if((a==='later'||a==='go')&&w.step===5&&!w.answer){
  w.answer=a;add(3,a==='later'?'我晚点再去。':'走吧。')
  if(a==='go')act(g,'area1',now)
 }else if(a==='area0'||a==='area1'){
  const n=Number(a.slice(-1))
  if(n!==w.area){w.area=n;add(-1,'来到'+places[n],'area')
   add(b?2:1,n?(w.posted?'谢谢老师，今天的事都办好了。':b?'接上 20 格电，大家就能看到通知了。':'送到这里的 20 份校刊，我来分发！'):'回来啦！电台还开着。')}
 }else if(a==='tap'){
  const t=w.tasks[w.area],ep=episode(w,b)
  t.step++
  if(t.step===1)add(-1,ep.title,'action')
  if(t.step===2)add(ep.who,ep.aside)
  if(t.step===3)add(3,[
    ['我来把这张照片翻过来。','别剪，我觉得这一段很好。'],
    ['接到了！帮我看一下有没有落下的。','尾巴也印上去，怎么样？'],
    ['先把菜名记下来，再调回去。','接好了，试试开关吧。'],
    ['啊，我站到另一边去。','再往左拉一点，照亮站牌。']
   ][2*b+w.area][t.round%2])
  if(t.step===4){
   w.stock+=ep.reward;t.step=0;t.round++
   add(ep.who,ep.ending)
   add(-1,ep.title+'  ·  '+units[b]+' +'+ep.reward,'notice')
   if(!w.invited){
    w.invited=true
    const c=w.chats[0]
    c.messages.push(msg(0,'老师，我在校门口等您。要一起去看看吗？','invite'))
    c.unread++
   }
   return units[b]+' +'+ep.reward
  }
 }else if((a==='reply0'||a==='reply1')&&w.contacts){
  const j=w.student,c=w.chats[j]
  if(c.reply<0){
   c.reply=Number(a.slice(-1))
   const [answer,result]=topics[b][j][c.reply]
   c.messages.push(msg(3,answer,'response'),msg(j,result))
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
  w.contacts=false;act(g,'area1',now)
  add(0,'老师，这边！我给您留了个位置。')
 }else if(/^buy[012]$/.test(a)){
  const j=Number(a.slice(-1)),{price,n}=quote(w,j)
  if(!n||price>w.stock)return '还差 '+(price-w.stock)+' '+units[b]
  w.stock-=price;w.machines[j]+=n
  if(w.machines[j]===n)add(0,facilities[b][j]+'开始运转了！'+(b?'要看看电表吗？':'要看看成品吗？'),'sample')
  return '−'+price+'　产量 +'+n*[1,6,25][j]+'/s'
 }else if(a==='boost'&&!w.boost){
  if(w.stock<30)return '还差 '+(30-w.stock)
  w.stock-=30;w.boost=true;return '强化完成 · 日常奖励 ×3'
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



