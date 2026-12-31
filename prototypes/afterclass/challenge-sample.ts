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
  activity:['工作','维修'],meter:'故障程度',budget:12,
  targets:[{ref:'printer',weight:1,problems:[
    {id:'plain',weight:1},
    {id:'dusty',weight:1,prefix:'积灰的',delta:5,tags:['积灰'],cards:['dust'],
      exits:[{action:'清洁',result:'clean',prefer:true}]}
  ]}],
  defaults:{success:'fixed',failure:'stop',timeout:'stop'},
  results:[{id:'fixed',text:'打印机恢复运转。'},{id:'stop',text:'暂时搁置。'},{id:'clean',text:'清掉灰尘就能正常打印了。'}]
}
export const workshop:Record<string,Episode>={
  service:{lines:[[-1,'顺着纸箱后面露出的电源线，发现了一台{目标}。']],challenge:fix,
    interaction:{taps:2,finishTaps:1,grants:[{template:'cloth',card:'深度调查'}],
      rules:{cards:{'搜索物资':{weight:3},'深度调查':{consumeItem:true}}},growth:{fixed:[4,4],clean:[4,5]}}},
  move:{lines:[[-1,'先挪出通道。']],challenge:{
    activity:['搬运'],meter:'剩余距离',budget:8,targets:[{ref:'printer',weight:1}],
    defaults:{success:'done',failure:'stop'},results:[{id:'done',text:'通道空出来了。'},{id:'stop',text:'先歇一会儿。'}]
  }}
}
export const workshopCatalog=compileChallenges(workshop,devices,deviceCards)
