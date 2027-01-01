import {stage,say,group,teacher,companion,narrator} from './roaming-replies'
import {compileChallenges,type Challenge,type Target,type Preset} from './challenge'
import type {Episode} from './roaming-content'

// Service is registered in the workshop pool. Move remains a standalone example.
export const devices:Target[]=[
  {id:'printer',name:'打印机',tags:['机械'],progress:35,cards:['jam']}
]
export const deviceCards:Preset[]=[
  {id:'jam',label:'卡纸',description:'纸张卷进了滚轴，电机咔哒一声停住了。',effect:'伤害',amount:3,sCost:0},
  {id:'dust',label:'扬起灰尘',description:'盖板刚掀开，一团灰尘便扑面而来。',effect:'伤害',amount:1,sCost:0}
]
export const fix:Challenge={
  activity:['工作','维修'],meter:'故障程度',objectMeter:[0,0,2,1,3,0],teamMeter:{name:'专注',weights:[0,0,1,2,3,0]},budget:12,
  targets:[{ref:'printer',weight:1,problems:[
    {id:'plain',weight:1},
    {id:'dusty',weight:1,prefix:'积灰的',delta:5,tags:['积灰'],cards:['dust'],
      exits:[{action:'清洁',result:'clean',prefer:true}]}
  ]}],
  defaults:{success:'fixed',failure:'stop',timeout:'stop'},
  results:[{id:'fixed',text:'打印机恢复运转。'},{id:'stop',text:'暂时搁置。记下故障，等管理员来处理。'},{id:'clean',text:'清掉灰尘就能正常打印了。'}]
}
export const workshop:Record<string,Episode>={
  service:{echo:{scope:'same-site',hint:'回同一处看看打印机',opening:'经过上次维修过的打印机，老师听见了平稳的走纸声。',action:'看来今天又有人来打印课表。看看出纸口。',verb:'查看新打印的课表',text:'出纸口多了一沓新课表。最上面那张写着「谢谢老师修好打印机！」',stat:4,amount:2},title:'修好打印机',lines:[[-1,'顺着纸箱后面露出的电源线，发现了一台{目标}。']],challenge:fix,
    replies:{0:group([
      [narrator('纸箱后面有一台{目标}，出纸口一点动静也没有。'),companion('老师，红灯一直在闪。','question'),teacher('好吧……我去看看。','sweat')],
      {when:{past:{event:'service',target:'printer',outcome:'success'}},weight:4,rows:[
       narrator('角落里摆着一台{目标}。'),teacher('上次修打印机的经验，居然这么快就派上用场了。')]},
      {when:{target:['积灰'],item:'cloth'},weight:3,rows:[narrator('这台{目标}的盖板上，手指轻轻一划就留了道印子。'),teacher('正好带了块布。')]},
      [narrator('顺着纸箱后面露出的电源线，发现了一台{目标}。')]
    ])},
    interaction:{
      ending:say([{when:{outcome:'success'},text:'纸页平稳地滑了出来。打印机恢复运转。'},
       {when:{outcome:'success'},text:'试印的字迹清清楚楚，打印机恢复运转。'}]),
      goal:'让打印机重新工作',opponent:'故障还没有排除的打印机',
      dialogue:{
       搜索物资:stage({by:'progress',lock:true,steps:[
        {at:0,lines:['我来看看是哪儿卡住了。','先沿着进纸的方向找找。']},
        {at:.3,lines:['这里好像还夹着一小片纸。','看看滚轴底下……']},
        {at:.7,lines:['再试着转一下滚轴吧。','最后检查一下出纸口。']}
       ]}),
       观察周围:['等等，里面好像有什么东西……','这里的齿轮好像不太对劲。'],
       深度调查:['把盖板拆开，先清理一下里面吧。','问题可能出在这根传动轴上。'],
       jam:['咔哒、咔哒……咔！','嗡——咔哒。'],dust:['噗……！','呼啦——']
      },
      finishTaps:3,grants:[{template:'cloth',card:'深度调查'}],
      rules:{cards:{'搜索物资':{weight:3},'深度调查':{consumeItem:true}}},growth:{fixed:[4,4],clean:[4,5]}}},
  move:{lines:[[-1,'先挪出通道。']],challenge:{
    activity:['搬运'],meter:'剩余距离',objectMeter:[2,2,0,0,0,0],teamMeter:{name:'耐力',weights:[3,2,1,0,0,0]},budget:8,targets:[{ref:'printer',weight:1}],
    defaults:{success:'done',failure:'stop'},results:[{id:'done',text:'通道空出来了。'},{id:'stop',text:'先歇一会儿。'}]
  }}
}
export const workshopCatalog=compileChallenges(workshop,devices,deviceCards)
