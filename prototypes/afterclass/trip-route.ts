/** The route declares concrete entities, objectives and outcomes, not per-card scripts. */
import type {Goal,UnitSpec} from './scene'
import {sceneKeywords} from './card-rules'
import type {IntentId} from './round'
import type {Skin} from './skins'
import type {TripItemStack} from './trip-items'

type SceneObject={
  type:'无人机'|'交谈者'|'设施'|'物品'|'演习目标';name:string;desc:string
  unit?:UnitSpec;intents?:readonly IntentId[];finds?:readonly TripItemStack[];complete?:string
}
type Scene={
  name:string;goal:Goal;objective:string;themes:readonly string[];objects:readonly SceneObject[];line:string
  success?:string;partial?:string;failure?:string;groupFailure?:string
  finds?:readonly TripItemStack[];skin?:Skin;exercise?:boolean
  successBranch?:{target:string;text:string}
  entryBenefit?:{after:string;target:string;reduce:number;text:string}
}
const target=(ids:string[],limit:number,timeout:'timeout'|'failure'='timeout',any=false,exercise=false):Goal=>
  ({kind:'targets',targets:ids,limit,timeout,any,defeat:exercise?'timeout':undefined})
const drone=(hp:number,defense=0):UnitSpec=>({kind:'enemy',hp,sCost:3,capacity:6,regen:1,speed:7,defense})
const practice=(meter:string,receives:UnitSpec['receives']):UnitSpec=>({kind:'exercise',hp:6,sCost:3,capacity:6,regen:1,finish:'恢复满',meter,receives,meterWeights:meter==='论点稳固度'?[0,0,0,0,2,3]:[1,2,2,0,0,0],speed:7})
export const scenes:readonly Scene[]=[
  {name:'废墟入口',goal:target(['e0'],8,'failure'),objective:'打开铁门',themes:sceneKeywords(['探索'],['警戒']),objects:[
    {type:'设施',name:'生锈的铁门',desc:'必须开启。调查找机关，挥击削弱阻碍。',intents:['缓慢合拢'],
      unit:{kind:'openable',hp:10,capacity:2,sCost:2},complete:'铁门终于停住，通路打开了。'},
    {type:'物品',name:'货箱',desc:'可选开启，观察能找到薄弱处。',unit:{kind:'openable',hp:6,capacity:3},finds:[{id:'maintenance-part',count:1}]}
  ],line:'老师，车辙一直通到门里。开门后就要出发了，要搜货箱的话记得先搜哦。',success:'通路打开，可以进入废墟。',failure:'未能打开通路，调查中止。'},
  {name:'警戒无人机',goal:target(['e0','e1'],6),objective:'击退两架无人机',themes:sceneKeywords(['作战','协作']),objects:[
    {type:'无人机',name:'无人机 A',desc:'习惯锁定后射击。',unit:{...drone(9,1),speed:9},intents:['锁定目标','普通射击']},
    {type:'无人机',name:'无人机 B',desc:'擅长干扰，首次受损会启用应急护盾。',unit:{...drone(9),speed:8,trait:{name:'应急防护',when:'hit',buff:'shield',amount:2}},intents:['干扰行动','普通射击']}
  ],line:'上面！两架无人机。先观察它们的动向，小心行动被打断。',success:'无人机退出了通道，我们先找个地方休息。',partial:'无法在警戒结束前击退全部无人机，调查队从侧门绕行。'},
  {name:'临时休息点',goal:{kind:'rest',limit:2},objective:'休整两轮',themes:sceneKeywords(['休息']),objects:[
    {type:'设施',name:'候车长椅',desc:'干燥，可以安心恢复。'},
    {type:'物品',name:'旧医疗箱',desc:'已取出可用补给。'}
  ],line:'先坐一会儿吧。长椅下面压着一张地下仓库的平面图。',finds:[{id:'warehouse-plan',count:1},{id:'medical-kit',count:1}],success:'休整结束，继续往地下仓库走。'},
  {name:'地下仓库',goal:target(['e0'],5),objective:'读取控制终端',themes:sceneKeywords(['探索']),objects:[
    {type:'设施',name:'控制终端',desc:'必须查明信息，无法靠挥击读取。',unit:{kind:'information',hp:12,sCost:2,capacity:3},intents:['自检'],
      complete:'终端记录显示，有位陌生的学生正在出口附近等待。'},
    {type:'物品',name:'储物柜',desc:'可选开启，里面似乎还有备用电源。',unit:{kind:'openable',hp:6,capacity:2},finds:[{id:'spare-battery',count:1}]}
  ],line:'终端上刚多了一条留言，先查清内容。储物柜也可以搜查。',success:'读完了记录，我们去见见留言的人。',partial:'终端还留着未读内容。先根据平面图找到出口方向。'},
  {name:'陌生的学生',goal:target(['e0'],5),objective:'消除陌生学生的疑虑',themes:sceneKeywords(['交流']),
    entryBenefit:{after:'地下仓库',target:'e0',reduce:2,text:'拿出刚查明的终端记录，她的疑虑稍微减轻了。'},objects:[
    {type:'交谈者',name:'陌生学生',desc:'怀疑调查队的来意；交谈降低疑虑，观察发现顾虑。',unit:{kind:'doubt',hp:10,sCost:2,capacity:4},intents:['试探询问'],
      complete:'她终于放下戒心：“沿着黄色标线走，就能找到出口。”'}
  ],line:'门边有一位陌生的学生，她不确定我们为什么来到这里。',success:'取得了她的信任，也知道了通往出口的标线。',partial:'她还没有完全相信我们。只好沿手绘地图继续调查。'},
  {name:'旧训练场',goal:target(['e0','e1'],4),objective:'击退训练无人机',themes:sceneKeywords(['作战','协作'],['探索']),objects:[
    {type:'无人机',name:'训练无人机 A',desc:'模拟射击。',unit:drone(6),intents:['普通射击','锁定目标']},
    {type:'无人机',name:'训练无人机 B',desc:'模拟干扰。',unit:drone(6),intents:['干扰行动','普通射击']}
  ],line:'前面是训练场，先完成标准动作练习。',success:'完成了训练场的行动练习。',partial:'训练未完全通过，按预留通道继续。'},
  {name:'模拟辩论席',skin:'校园辩论',exercise:true,goal:target(['e0','e1'],4,'timeout',false,true),objective:'回应两条论点',themes:sceneKeywords(['交流','协作'],['战斗','调查']),objects:[
    {type:'演习目标',name:'论手 A',desc:'提出论点，等待回应。',unit:practice('论点稳固度',['伤害','观察力','调查力','说服力']),intents:['锁定目标','普通射击']},
    {type:'演习目标',name:'论手 B',desc:'试图打断我方发言。',unit:practice('论点稳固度',['伤害','观察力','调查力','说服力']),intents:['干扰行动','普通射击']}
  ],line:'屏幕切换到模拟辩论。这里使用临时的演习状态，不会造成实际受伤。',success:'两条论点均得到回应，演习完成。',partial:'辩论演习未完全通过，仍可继续下一项练习。'},
  {name:'室内棒球场',skin:'校园棒球',exercise:true,goal:target(['e0','e1'],4,'timeout',false,true),objective:'通过两道守备挑战',themes:sceneKeywords(['运动']),objects:[
    {type:'演习目标',name:'内野守备',desc:'练习打击和推进。',unit:practice('守备难度',['伤害','观察力','调查力']),intents:['普通射击','锁定目标']},
    {type:'演习目标',name:'外野守备',desc:'练习传球与突破封锁。',unit:practice('守备难度',['伤害','观察力','调查力']),intents:['干扰行动','普通射击']}
  ],line:'第二项是模拟棒球守备练习，不需要伤害任何同学。',success:'两项守备练习完成。',partial:'守备练习未完全通过，模拟结束。'},
  {name:'撤离遭遇',goal:target(['e0','e1'],6,'failure',true),objective:'击退重型无人机，或打开安全门',themes:sceneKeywords(['探索','作战','协作']),
    entryBenefit:{after:'陌生的学生',target:'e1',reduce:2,text:'顺着学生指示的黄色标线，找到了安全门的释放拉杆。'},objects:[
    {type:'无人机',name:'重型无人机',desc:'入场拥有额外护盾。可正面击退，也可以避开。',unit:{...drone(16,1),trait:{name:'加固外壳',when:'enter',buff:'shield',amount:3}},intents:['普通射击','锁定目标']},
    {type:'设施',name:'安全门',desc:'半开，调查或挥击可以打开。',unit:{kind:'openable',hp:6,capacity:2},complete:'安全门已经打开。'}
  ],line:'出口在墙边！是击退无人机，还是让同伴打开安全门？',success:'重型无人机退场，调查队安全撤离。',successBranch:{target:'e1',text:'安全门已经开启，调查队从门边安全撤离。'},failure:'未能排除阻碍，撤离失败，调查中止。'},
  {name:'调查结束',goal:{kind:'end',limit:0},objective:'返回通讯终端',themes:sceneKeywords([]),objects:[
    {type:'设施',name:'运输站出口',desc:'已抵达。'}
  ],line:'老师，我们抵达运输站了。收好这次的调查记录吧。'}
]
