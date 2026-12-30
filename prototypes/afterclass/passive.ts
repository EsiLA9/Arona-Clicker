import type {World,DialogueLine} from './engine'
import {active} from './stories'

type PassiveStoryEntry = {id:string, line:number, area:number, action?:string,finish:string,taps:number,lines:DialogueLine[]}
const entries:PassiveStoryEntry[]=[
 {id:'ink',line:0,area:0,action:'抬起头',finish:'擦掉墨迹',taps:3,lines:[[0,'老师，别动。您脸上有个字。', 'sweat'],[3,'什么字？'],[0,'「急」。下次别趴在加急稿上睡了。', 'joy']]},
 {id:'bell',line:0,area:0,action:'听听铃声',finish:'按住播放键',taps:4,lines:[[2,'我把放学铃录下来了。', 'joy'],[1,'那能再放一遍吗？', 'question'],[1,'今天第一次响的时候，我还在考试。', 'gloom']]},
 {id:'extra',line:0,area:0,action:'翻开校刊',finish:'帮忙找找',taps:2,lines:[[1,'老师，校刊能加一栏寻物启事吗？', 'bow'],[0,'丢了什么？', 'question'],[1,'写好的寻物启事。', 'sweat']]},
 {id:'cat',line:0,area:1,action:'蹲下看看',finish:'铺好校刊',taps:3,lines:[[1,'刚才那位读者又来了。', 'joy'],[3,'要留一份吗？'],[1,'要两份。一份垫着睡，一份盖肚子。', 'love']]},
 {id:'fold',line:0,area:1,action:'抬头看',finish:'接住纸飞机',taps:2,lines:[[0,'有人把校刊折成飞机了！', 'sweat'],[1,'飞过马路了……', 'tremble'],[0,'记一下，今天第一次有校外读者。', 'joy']]},
 {id:'rain',line:0,area:1,action:'靠近一点',finish:'把校刊搬进来',taps:4,lines:[[1,'老师，往屋檐里站一点。', 'bow'],[1,'再往里一点。', 'tremble'],[3,'好好，给校刊腾个干燥的位置。']]},
 {id:'echo',line:1,area:0,action:'试着回应',finish:'走到走廊',taps:3,lines:[[2,'喂，听得到吗？', 'question'],[3,'听得到。'],[2,'老师，您得先走到走廊上去。', 'sweat']]},
 {id:'dark',line:1,area:0,action:'关掉台灯',finish:'数一数星星',taps:5,lines:[[0,'关灯以后，天花板上有星星。', 'love'],[2,'那是去年贴的夜光贴纸。', 'joy'],[0,'去年我们居然一次也没准时关过灯啊。', 'gloom']]},
 {id:'quiet',line:1,area:0,action:'戴上耳机',finish:'听雨',taps:3,lines:[[2,'刚才那十秒空白，我想留着。', 'bow'],[3,'为什么？'],[2,'仔细听，有雨落在话筒罩上的声音。', 'love']]},
 {id:'bus',line:1,area:1,action:'望向车站',finish:'挥挥手',taps:2,lines:[[1,'老师，刚才那辆空车也停了一下。', 'question'],[1,'司机问我是不是没带零钱。', 'sweat'],[3,'下次也朝他挥挥手吧。']]},
 {id:'sign',line:1,area:1,action:'弯下腰',finish:'贴好通知',taps:3,lines:[[0,'停课通知贴得够低吗？', 'question'],[1,'再低一点就只剩猫看得见了。', 'gloom'],[0,'它今天也白跑了一趟嘛。', 'love']]},
 {id:'light',line:1,area:1,action:'望向广播室',finish:'闪两下灯',taps:2,lines:[[1,'广播室的灯闪了两下。', 'tremble'],[2,'收到请闪两下！', 'joy'],[1,'老师，借我一下手电筒。', 'bow']]}
]

export const payout=3
function current(w:World,line:number){
 const cursor=w.chatter[w.area]
 return entries.find(e=>e.id===cursor.id&&e.line===line&&e.area===w.area)
}
export function passiveInput(w:World,line:number){
 const c=w.chatter[w.area],entry=current(w,line)
 if(entry&&c.collect)return {verb:entry.finish,total:entry.taps,done:c.done,reward:payout}
 const verb=entry&&c.next===1?entry.action:undefined
 return {verb:verb??'点击',total:1,done:0,reward:0}
}
export function chatter(w:World,line:number){
 if(active(w)||w.contacts||w.mode!=='chat'||(!w.work&&w.area===0))return false
 const c=w.chatter[w.area]
 let entry=current(w,line)
 if(entry&&c.collect){
  if(++c.done<entry.taps)return 'charging'
  c.collect=false
  c.done=0
  w.stock+=payout
  return 'paid'
 }
 if(!entry||!entry.lines[c.next]){
  const pool=entries.filter(e=>e.line===line&&e.area===w.area&&e!==entry)
  entry=pool[Math.floor(Math.random()*pool.length)]
  if(!entry)return false
  c.id=entry.id
  c.next=0
 }
 const [who,text,emotion]=entry.lines[c.next++]
 c.collect=c.next===entry.lines.length
 c.done=0
 w.messages.push({who,text,kind:'passive',emotion})
 let remaining=90
 for(let n=w.messages.length-1;n>=0;n--){
  if(w.messages[n].kind==='passive'&&--remaining<0){w.messages.splice(n,1);break}
 }
 w.anchor=-1
 w.unread=0
 return 'line'
}
