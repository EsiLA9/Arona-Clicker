import type {World,DialogueLine} from './engine'
export type Session={id:string;node:number;done:number;total:number;line:number;area:number;serial:number}
type Pick={label:string;say:string;next?:number;effect?:Effect}
type Beat={says?:DialogueLine[];button?:string;count?:number;choices?:Pick[];effect?:Effect;next?:number;end?:boolean}
type Effect='radio'|'help'|'quiet'|'invite'|'stock'|'bond'|'badge'
type Tale={id:string;line:number;area:number;who:number;title:string;tease:string;needs?:(w:World)=>boolean;beats:Beat[]}
export const tales:Tale[]=[
 {id:'live',line:0,area:0,who:2,title:'十秒钟的回声',tease:'小满已经收起话筒，指示灯却还亮着。',beats:[
  {says:[[2,'老师，收工之前帮我看看设备？我好像听到了两次下课铃。','question']],button:'检查设备',count:5},
  {says:[[-1,'指示灯轻轻跳了一下。走廊的喇叭里，传来你刚才说的「收工」。'],[2,'……老师，从哪一句开始，全校都听得见？','sweat']],choices:[{label:'告诉她，去找开关',say:'从收工那句开始。别慌，我找开关。',next:2},{label:'问问阿遥',say:'我问问在走廊校对的阿遥。',effect:'help',next:4},{label:'让她说完',say:'只剩十秒了。还有什么想说的吗？',effect:'quiet',next:5}]},
  {says:[[2,'蓝灯下面那排。慢一点，别把晚铃也关了。']],button:'寻找开关',count:3},
  {says:[[-1,'指尖摸到一个小小的拨片。灯还亮着。']],button:'按下开关',effect:'radio',next:6},
  {says:[[2,'那我守着话筒。她回了的话，替我问问……刚才真的很响吗？','tremble']],effect:'invite',end:true},
  {says:[[2,'那，走得最慢的那个人，也不用跑哦。'],[-1,'走廊尽头的脚步，真的慢了下来。']],end:true},
  {says:[[2,'听，安静了。下次试播，您来做第一个听众吧。']],effect:'invite'}]},
 {id:'proof',line:0,area:0,who:0,title:'倒过来的社团照',tease:'末页的人都在倒立，只有树是正的。',beats:[
  {says:[[0,'不一定是装反了。老师看看树，再看看我们的脚。']],button:'翻看样张',count:2},
  {says:[[0,'我们在练倒立！要把这张照片留下吗？']],choices:[{label:'原样印出来',say:'就叫「看世界的另一面」。',effect:'bond',next:2},{label:'另外印一张',say:'给不想倒立的读者也印一张。',next:3}]},
  {says:[[0,'好。我把标题这行也倒着排。']],end:true},{says:[[0,'这两份留给您。封面不一样，里面的我们是一样的。']],effect:'stock'}]},
 {id:'wind',line:0,area:1,who:1,title:'风替谁订了校刊',tease:'最后一份校刊挂在栏杆上。',beats:[
  {says:[[1,'别追！风把它翻到征订那一页了。']],button:'压住纸角',count:2},{says:[[1,'订户姓名：东南风。地址：操场上空。老师，要留着吗？']],choices:[{label:'留一份给风',say:'送到这里就算签收。',effect:'bond'},{label:'在页角签收',say:'值日生代风签收。'}]},{says:[[1,'明天还会来的。这位读者从不迟到。']]}]},
 {id:'stamp',line:0,area:1,who:0,title:'猫尾巴的纪念章',tease:'阿遥藏着一枚刚刻好的印章。',beats:[{says:[[0,'差一点，猫尾巴还在框外面。']],button:'对齐纸边',count:3},{says:[[0,'好了。手心里的那枚不能投递，纸上的两份给您。']],effect:'stock'}]},
 {id:'signal',line:1,area:0,who:2,title:'空教室正在点菜',tease:'电台的杂音里，传来一声「少葱」。',beats:[{says:[[2,'不该啊，今天学校明明停课。听——又有一碗。']],button:'旋动调频钮',count:4},{says:[[2,'隔壁的午餐台串台了。要不要回一句？']],choices:[{label:'两碗，谢谢',say:'两碗，谢谢。',effect:'bond'},{label:'留下应急频道',say:'先把频道留给等通知的人。'}]},{says:[[2,'调好了。我录了十秒，免得下次找不回来。']],effect:'radio'},{says:[[0,'校门口也听得清了。过来时找我吧。']],effect:'invite'}]},
 {id:'lamp',line:1,area:0,who:0,title:'最后一颗蓝灯',tease:'有人偷偷给值班灯画了眼睛。',beats:[{says:[[0,'看这里，它不是坏了，它只是眨眼。']],button:'遮住灯光',count:2},{says:[[0,'放开手，它又醒了。今天就让它陪我们值班吧。']]}]},
 {id:'board',line:1,area:1,who:1,title:'站牌上慢了两分钟',tease:'千禾在给站牌上的时间描边。',beats:[{says:[[1,'表慢了，站牌倒是一分不差。老师，等一班车吗？']],choices:[{label:'等最后一班',say:'等到末班车吧。',effect:'bond'},{label:'先陪你站一会儿',say:'不坐车也能来送人。'}]},{says:[[1,'好。今天有人和我一起，把末班车目送到拐角。']]}]},
 {id:'wire',line:1,area:1,who:2,title:'从屋檐借一点光',tease:'一根线刚好够到站牌下。',beats:[{says:[[2,'往站牌这边一点，等车的人就不用踮着脚看了。']],button:'放出延长线',count:3},{says:[[2,'最后这截，您来接？']],button:'接上小灯'},{says:[[2,'路牌下面亮了！两格多余的电，收回充电盒吧。']],effect:'stock'}]},
 {id:'label',line:0,area:0,who:2,title:'试播台的纸标签',tease:'蓝开关多了一张手写标签。',needs:w=>w.facts.includes('radio'),beats:[{says:[[2,'上次的广播，您一定还记得。标签贴这里好吗？']],button:'贴上标签'},{says:[[2,'好。以后谁接班，都不用再摸黑找它。']]}]},
 {id:'returned',line:1,area:1,who:1,title:'钥匙的回信',tease:'失物篮里留下了一张感谢便签。',needs:w=>w.lost===2,beats:[{says:[[1,'拿回钥匙的人没署名，只画了一盏亮着的灯。']],button:'把便签夹好'},{says:[[1,'那就让每个回家的人都看到吧。']]}]}]
// Each ordinary district has its own one-time story; recurring chatter uses fixed roaming anchors.
tales.push(
 {id:'district-hall-clock',line:0,area:3,who:2,title:'值日生的最后一张表',tease:'设备表最后一栏还空着。',beats:[{says:[[2,'老师，最后一间教室的灯到底有没有关？']],button:'核对值日表',count:3},{says:[[0,'表上写着：还要检查窗边的开关。']],choices:[{label:'一起去看看',say:'一起去吧。',next:2},{label:'先留下便签',say:'把这条写在值日表上。',next:3}]},{says:[[2,'已经关好了！剩下的备用物资交给老师。']],effect:'stock',end:true},{says:[[0,'明天的值日生一定看得懂。']],end:true}]},
 {id:'district-hall-stop',line:1,area:3,who:0,title:'停课日的教室灯',tease:'空走廊里还亮着一间教室。',beats:[{says:[[0,'今天没上课，但值班还是要做完。']],button:'确认电灯',count:4},{says:[[0,'关好了。这样明天回来时不会摸黑。']],effect:'stock'}]},
 {id:'district-river-boat',line:0,area:4,who:1,title:'纸船的航线',tease:'亭子前有一架写着名字的纸船。',beats:[{says:[[1,'老师，给纸船写一个目的地吗？']],choices:[{label:'去河的尽头',say:'去河流的尽头吧。'},{label:'回到有风的地方',say:'回到最初的风里。'}]},{says:[[1,'它已经顺着水纹走了。','joy']],button:'目送纸船',count:3}]},
 {id:'district-river-rain',line:1,area:4,who:1,title:'亭子借来一盏灯',tease:'雨里的亭子还没有开灯。',beats:[{says:[[1,'借一盏灯的话，等雨的人就能看清路。']],button:'摆好提灯',count:3},{says:[[1,'好了。老师也可以在这里避一会儿雨。']],effect:'bond'}]},
 {id:'district-club-poster',line:0,area:5,who:0,title:'留一张空白海报',tease:'公告栏还有一块没有人占用的地方。',beats:[{says:[[0,'老师，有一块空白的位置。应该留给哪个社团？']],choices:[{label:'留给新社团',say:'给下次来报名的人。',effect:'bond'},{label:'写上欢迎',say:'写一句欢迎来这里。'}]},{says:[[0,'好，公告栏不一定要全部填满。','joy']],button:'贴上空白纸',count:3}]},
 {id:'district-club-return',line:1,area:5,who:2,title:'重新开门的计划',tease:'活动室里留着一串新的值日安排。',beats:[{says:[[2,'等开放以后，这间房就不会这么安静了。']],button:'整理安排',count:4},{says:[[2,'先把灯和画笔准备好，等他们回来。']],effect:'stock'}]}
)

export const tale=(id:string)=>tales.find(t=>t.id===id)!
export const active=(w:World)=>w.sessions[w.area]??null
export function candidates(w:World,b:number){return tales.filter(t=>t.area===w.area&&t.line===b&&(!t.needs||t.needs(w))&&!w.seen.includes(t.id))}
export function prompt(w:World){const s=active(w);if(!s)return null;const t=tale(s.id),beat=t.beats[s.node];return {t,s,beat,token:[s.line,s.area,s.serial,s.node,s.done].join('-')}}
function flag(w:World,key:string){if(!w.facts.includes(key))w.facts.push(key)}
export function inviteToGate(w:World){
 if(w.invited)return;w.invited=true
 w.chats[0].messages.push({who:0,text:'老师，我在校门口等您。要一起去看看吗？',kind:'invite'})
 w.chats[0].unread++
}
function effect(w:World,k?:Effect){
 if(k==='invite')inviteToGate(w)
 if(k==='help'&&!w.facts.includes('help')){flag(w,'help');w.chats[0].messages.push({who:0,text:'广播还没关？我找到值班手册了，要我读给您听吗？',kind:'clue'});w.chats[0].unread++}
 if(k==='radio'||k==='quiet')flag(w,k)
 if(k==='bond')flag(w,'bond:'+tale(active(w)!.id).who)
 if(k==='stock'){w.stock+=2;w.messages.push({who:-1,text:'收到两份备用物资 · +2 '+(active(w)!.line?'电量':'校刊'),kind:'notice'})}
}
// Both authored stories and repeatable walks publish through the same dialogue representation.
export function dialogueMessage([who,text,emotion]:DialogueLine){return {who,text,kind:who<0?'action':'',emotion}}
function enter(w:World,s:Session,n:number){
 const t=tale(s.id)
 while(n<t.beats.length){
  const b=t.beats[n];s.node=n;s.done=0;s.total=b.count??1
  for(const row of b.says??[])w.messages.push(dialogueMessage(row))
  if(b.button||b.choices)return
  effect(w,b.effect)
  // A terminal vignette may explicitly end instead of falling into another branch.
  if(b.end)break
  n=b.next??n+1
 }
 if(!w.seen.includes(t.id))w.seen.push(t.id)
 w.sessions[w.area]=null
}
export function begin(w:World,b:number,id?:string){
 if(active(w))return false
 const t=id?candidates(w,b).find(t=>t.id===id):candidates(w,b)[0]
 if(!t)return false
 const s:Session={id:t.id,node:0,done:0,total:1,area:w.area,line:b,serial:++w.serial}
 w.sessions[w.area]=s;w.work=true;enter(w,s,0);return true
}
export function advance(w:World,b:number,token:string,choice?:number){
 const p=prompt(w);if(!p||p.token!==token||b!==p.s.line||p.s.area!==w.area)return false
 const {beat,s}=p
 if(beat.choices){if(choice===undefined||!beat.choices[choice])return false
  const answer=beat.choices[choice];w.messages.push({who:3,text:answer.say,kind:'',choiceReceipt:{title:'如何回答？',labels:beat.choices.map(k=>k.label),selected:choice}});effect(w,answer.effect);enter(w,s,answer.next??s.node+1)
 }else{if(choice!==undefined||!beat.button)return false;if(++s.done<s.total)return true;effect(w,beat.effect);enter(w,s,beat.next??s.node+1)}
 return true
}
export function answerClue(w:World){
 if(!w.contacts||w.student!==0||!w.facts.includes('help')||w.facts.includes('radio'))return false
 flag(w,'radio');flag(w,'heard-clue');w.chats[0].messages.push({who:3,text:'麻烦你了，我听着。',kind:''},{who:0,text:'蓝标拨片拨回去就好。我顺手给电台留了一段录音，等您回去听。',kind:''})
 return true
}
